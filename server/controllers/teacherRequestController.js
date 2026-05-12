const db = require('../db');
const bcrypt = require('bcryptjs');
const { sendTeacherApprovalEmail, sendTeacherRejectionEmail } = require('../mailer');
const { addTeacherRequestClient, broadcastTeacherRequestsChanged } = require('../realtime');

const DEFAULT_TEACHER_PASSWORD = 'Teacher@123';
const TEACHER_LOGIN_URL = process.env.TEACHER_LOGIN_URL || process.env.FRONTEND_URL || 'http://localhost:5173/teacher/login';

function clean(value) {
    return typeof value === 'string' ? value.trim() : value;
}

function normalizeRequestBody(body = {}) {
    return {
        full_name: clean(body.full_name || body.fullName || body.name),
        email: clean(body.email)?.toLowerCase(),
        phone: clean(body.phone),
        institution: clean(body.institution || body.school),
        department: clean(body.department || body.subject),
        title: clean(body.title || body.experience),
        employee_id: clean(body.employee_id || body.employeeId),
        reason: clean(body.reason),
    };
}

async function writeActivity(connection, req, action, targetType, targetId, details = {}) {
    await connection.query(
        `INSERT INTO activity_logs (user_id, action, target_type, target_id, details, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            req.user?.id || null,
            action,
            targetType,
            targetId || null,
            JSON.stringify(details),
            req.ip || null,
            req.get('user-agent')?.slice(0, 500) || null,
        ]
    );
}

async function sendApprovalEmail({ request, temporaryPassword }) {
    return sendTeacherApprovalEmail({
        toEmail: request.email,
        fullName: request.full_name,
        temporaryPassword,
        loginUrl: TEACHER_LOGIN_URL,
        institution: request.institution,
        department: request.department,
        title: request.title,
    });
}

async function sendRejectionEmail({ request, reviewNote }) {
    return sendTeacherRejectionEmail({
        toEmail: request.email,
        fullName: request.full_name,
        reviewNote,
        institution: request.institution,
        department: request.department,
        title: request.title,
    });
}

async function logEmailActivity(req, action, requestId, details = {}) {
    try {
        await db.query(
            `INSERT INTO activity_logs (user_id, action, target_type, target_id, details, ip_address, user_agent)
             VALUES (?, ?, 'teacher_request', ?, ?, ?, ?)`,
            [
                req.user?.id || null,
                action,
                requestId,
                JSON.stringify(details),
                req.ip || null,
                req.get('user-agent')?.slice(0, 500) || null,
            ]
        );
    } catch (error) {
        console.error('Email activity log error:', error.message);
    }
}

exports.submitRequest = async (req, res, next) => {
    const request = normalizeRequestBody(req.body);

    try {
        const requiredFields = ['full_name', 'email', 'institution', 'department', 'title'];
        const missingField = requiredFields.find((field) => !request[field]);
        if (missingField) {
            return res.status(400).json({ message: 'Vui lòng nhập đầy đủ thông tin bắt buộc.' });
        }

        const [existingUsers] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [request.email]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ message: 'Email này đã tồn tại trong hệ thống.' });
        }

        const [existingReqs] = await db.query(
            'SELECT id FROM teacher_requests WHERE email = ? AND status = "pending" LIMIT 1',
            [request.email]
        );
        if (existingReqs.length > 0) {
            return res.status(400).json({ message: 'Bạn đã gửi yêu cầu trước đó, vui lòng chờ duyệt.' });
        }

        const [result] = await db.query(
            `INSERT INTO teacher_requests (full_name, email, phone, institution, department, title, employee_id, reason)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                request.full_name,
                request.email,
                request.phone || null,
                request.institution,
                request.department,
                request.title,
                request.employee_id || null,
                request.reason || null,
            ]
        );

        broadcastTeacherRequestsChanged({ action: 'submitted', requestId: result.insertId });

        res.status(201).json({
            success: true,
            message: 'Yêu cầu của bạn đã được gửi. Quản trị viên sẽ xem xét và liên hệ.',
        });
    } catch (error) {
        next(error);
    }
};

exports.getAllRequests = async (req, res, next) => {
    try {
        const [rows] = await db.query(`
            SELECT tr.*,
                   reviewer.name AS reviewed_by_name,
                   teacher.status AS teacher_status
            FROM teacher_requests tr
            LEFT JOIN users reviewer ON reviewer.id = tr.reviewed_by
            LEFT JOIN users teacher ON teacher.id = tr.user_id
            ORDER BY FIELD(tr.status, 'pending', 'approved', 'rejected'), tr.submitted_at DESC
        `);
        res.json(rows);
    } catch (error) {
        next(error);
    }
};

exports.streamRequests = (req, res) => {
    res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    res.write('event: connected\ndata: {"success":true}\n\n');

    const removeClient = addTeacherRequestClient(res);
    const keepAlive = setInterval(() => {
        res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
        clearInterval(keepAlive);
        removeClient();
    });
};

exports.approveRequest = async (req, res, next) => {
    const { id } = req.params;
    const { review_note } = req.body || {};
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [reqRows] = await connection.query('SELECT * FROM teacher_requests WHERE id = ? FOR UPDATE', [id]);
        if (!reqRows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy yêu cầu.' });
        }

        const request = reqRows[0];
        if (request.status !== 'pending') {
            await connection.rollback();
            return res.status(400).json({ message: 'Yêu cầu này đã được xử lý.' });
        }

        const [existingUsers] = await connection.query(
            'SELECT id, role, status FROM users WHERE email = ? LIMIT 1',
            [request.email]
        );

        let teacherUserId;
        let createdUser = false;

        if (existingUsers.length) {
            const existing = existingUsers[0];
            if (existing.role !== 'teacher') {
                await connection.rollback();
                return res.status(409).json({ message: 'Email này đã thuộc về một tài khoản không phải giảng viên.' });
            }
            teacherUserId = existing.id;
        } else {
            const hashedPassword = await bcrypt.hash(DEFAULT_TEACHER_PASSWORD, 10);
            const [userResult] = await connection.query(
                `INSERT INTO users (name, email, password, role, status)
                 VALUES (?, ?, ?, 'teacher', 'active')`,
                [request.full_name, request.email, hashedPassword]
            );
            teacherUserId = userResult.insertId;
            createdUser = true;
        }

        await connection.query(
            `INSERT INTO teacher_profiles (user_id, phone, institution, department, title, employee_id)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                phone = VALUES(phone),
                institution = VALUES(institution),
                department = VALUES(department),
                title = VALUES(title),
                employee_id = VALUES(employee_id)`,
            [
                teacherUserId,
                request.phone || null,
                request.institution,
                request.department,
                request.title,
                request.employee_id || null,
            ]
        );

        await connection.query(
            `UPDATE teacher_requests
             SET status = 'approved',
                 user_id = ?,
                 review_note = ?,
                 reviewed_by = ?,
                 reviewed_at = NOW()
             WHERE id = ?`,
            [
                teacherUserId,
                clean(review_note) || 'Đã xác minh thông tin và cấp quyền giảng viên.',
                req.user?.id || null,
                id,
            ]
        );

        await writeActivity(connection, req, 'teacher_request_approved', 'teacher_request', id, {
            teacherUserId,
            email: request.email,
            createdUser,
        });

        await connection.commit();
        broadcastTeacherRequestsChanged({ action: 'approved', requestId: Number(id) });

        let emailSent = false;
        let emailError = null;
        try {
            await sendApprovalEmail({
                request,
                temporaryPassword: createdUser ? DEFAULT_TEACHER_PASSWORD : null,
            });
            emailSent = true;
            await logEmailActivity(req, 'teacher_approval_email_sent', id, { email: request.email });
        } catch (mailError) {
            emailError = mailError.message;
            await logEmailActivity(req, 'teacher_approval_email_failed', id, {
                email: request.email,
                error: mailError.message,
            });
        }

        const baseMessage = createdUser
            ? 'Đã duyệt yêu cầu và tạo tài khoản giảng viên.'
            : 'Đã duyệt yêu cầu và liên kết với tài khoản giảng viên hiện có.';

        res.json({
            success: true,
            message: emailSent ? `${baseMessage} Email thông báo đã được gửi.` : baseMessage,
            temporaryPassword: createdUser ? DEFAULT_TEACHER_PASSWORD : null,
            emailSent,
            emailError,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email này đã tồn tại trong hệ thống.' });
        }
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.rejectRequest = async (req, res, next) => {
    const { id } = req.params;
    const { review_note } = req.body || {};
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [reqRows] = await connection.query('SELECT * FROM teacher_requests WHERE id = ? FOR UPDATE', [id]);
        if (!reqRows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy yêu cầu.' });
        }

        const request = reqRows[0];
        if (request.status !== 'pending') {
            await connection.rollback();
            return res.status(400).json({ message: 'Yêu cầu này đã được xử lý.' });
        }

        const note = clean(review_note) || 'Thông tin chưa đáp ứng điều kiện cấp tài khoản giảng viên.';
        await connection.query(
            `UPDATE teacher_requests
             SET status = 'rejected',
                 review_note = ?,
                 reviewed_by = ?,
                 reviewed_at = NOW()
             WHERE id = ?`,
            [note, req.user?.id || null, id]
        );

        await writeActivity(connection, req, 'teacher_request_rejected', 'teacher_request', id, {
            email: request.email,
            note,
        });

        await connection.commit();
        broadcastTeacherRequestsChanged({ action: 'rejected', requestId: Number(id) });

        let emailSent = false;
        let emailError = null;
        try {
            await sendRejectionEmail({ request, reviewNote: note });
            emailSent = true;
            await logEmailActivity(req, 'teacher_rejection_email_sent', id, { email: request.email });
        } catch (mailError) {
            emailError = mailError.message;
            await logEmailActivity(req, 'teacher_rejection_email_failed', id, {
                email: request.email,
                error: mailError.message,
            });
        }

        res.json({
            success: true,
            message: emailSent
                ? 'Đã từ chối yêu cầu và gửi email lý do cho giảng viên.'
                : 'Đã từ chối yêu cầu nhưng email chưa gửi được.',
            emailSent,
            emailError,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.sendWelcomeEmail = async (req, res, next) => {
    const { id } = req.params;
    const resetPassword = req.body?.resetPassword !== false;

    try {
        const [rows] = await db.query(
            `SELECT tr.*, u.id AS teacher_user_id, u.email AS user_email
             FROM teacher_requests tr
             LEFT JOIN users u ON u.id = tr.user_id
             WHERE tr.id = ?
             LIMIT 1`,
            [id]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy yêu cầu.' });
        }

        const request = rows[0];
        if (request.status !== 'approved') {
            return res.status(400).json({ message: 'Chỉ có thể gửi email cho yêu cầu đã được duyệt.' });
        }

        if (!request.user_id) {
            return res.status(400).json({ message: 'Yêu cầu đã duyệt nhưng chưa liên kết với tài khoản giảng viên.' });
        }

        let temporaryPassword = null;
        if (resetPassword) {
            temporaryPassword = DEFAULT_TEACHER_PASSWORD;
            const hashedPassword = await bcrypt.hash(temporaryPassword, 10);
            await db.query('UPDATE users SET password = ?, status = "active" WHERE id = ?', [hashedPassword, request.user_id]);
        }

        await sendApprovalEmail({ request, temporaryPassword });
        await logEmailActivity(req, 'teacher_approval_email_resent', id, {
            email: request.email,
            resetPassword,
        });

        res.json({
            success: true,
            message: resetPassword
                ? 'ÄÃ£ cáº¥p láº¡i máº­t kháº©u táº¡m thá»i vÃ  gá»­i email chÃ o má»«ng cho giáº£ng viÃªn.'
                : 'ÄÃ£ gá»­i email chÃ o má»«ng cho giáº£ng viÃªn.',
            emailSent: true,
            temporaryPassword,
        });
    } catch (error) {
        await logEmailActivity(req, 'teacher_approval_email_failed', id, { error: error.message });
        next(error);
    }
};
