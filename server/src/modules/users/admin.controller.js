const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../../infrastructure/database/pool');
const usersService = require('./users.service');
const { USER_STATUSES } = usersService;
const authSessionService = require('../auth/session.service');
const { logActivity } = require('../../shared/activityLog');
const { safeCreateNotification } = require('../notifications/notifications.service');
const studentBatchExcelService = require('./studentBatchExcel.service');
const teacherBatchExcelService = require('./teacherBatchExcel.service');

// HTTP shell quản lý người dùng (Admin) — flow, status code và message tiếng
// Việt giữ nguyên văn từ adminController cũ.

function toNumber(value) {
    return Number(value || 0);
}

exports.getUsers = async (req, res, next) => {
    try {
        const {
            search = '',
            role = 'all',
            status = 'all',
            cohort_class = '',
            cohortClass = '',
            activation_status = 'all',
            assignment_status = 'all',
        } = req.query;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 100);
        const offset = (page - 1) * limit;

        const effectiveCohortClass = cohort_class || cohortClass || '';

        const { total, users, summaryRows, roleSummary, cohorts } = await usersService.listUsers({
            search,
            role,
            status,
            cohort_class: effectiveCohortClass,
            activation_status,
            assignment_status,
            limit,
            offset,
        });

        const summary = summaryRows.reduce((acc, row) => {
            acc.all += toNumber(row.total);
            acc[row.role] = (acc[row.role] || 0) + toNumber(row.total);
            acc[row.status] = (acc[row.status] || 0) + toNumber(row.total);
            return acc;
        }, { all: 0, active: 0, locked: 0, inactive: 0, admin: 0, teacher: 0, student: 0 });

        res.json({
            success: true,
            data: users.map((user) => ({
                ...user,
                quiz_count: toNumber(user.quiz_count),
                question_count: toNumber(user.question_count),
                attempt_count: toNumber(user.attempt_count),
                assigned_courses_count: toNumber(user.assigned_courses_count),
                classes_count: toNumber(user.classes_count),
                enrollment_count: toNumber(user.enrollment_count),
                assigned_roles: typeof user.assigned_roles === 'string' && user.assigned_roles.trim()
                    ? user.assigned_roles.split(',').filter(Boolean)
                    : [],
                course_assignments_detail: Array.isArray(user.course_assignments_detail)
                    ? user.course_assignments_detail
                    : [],
                teaching_classes_detail: Array.isArray(user.teaching_classes_detail)
                    ? user.teaching_classes_detail
                    : [],
            })),
            summary,
            roleSummary,
            cohorts,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(Math.ceil(total / limit), 1),
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.updateUserStatus = async (req, res, next) => {
    try {
        const userId = Number(req.params.id);
        const { status } = req.body;

        if (!USER_STATUSES.includes(status)) {
            return res.status(400).json({ message: 'Trạng thái tài khoản không hợp lệ.' });
        }

        const user = await usersService.getUserBasic(userId);
        if (!user) {
            return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
        }

        if (user.role === 'admin') {
            return res.status(400).json({ message: 'Không thể khóa hoặc mở tài khoản quản trị viên tại màn hình này.' });
        }

        if (user.id === req.user.id) {
            return res.status(400).json({ message: 'Không thể tự thay đổi trạng thái tài khoản của chính bạn.' });
        }

        await usersService.setUserStatus(userId, status);
        await logActivity(req, status === 'locked' ? 'user_locked' : 'user_status_updated', 'user', userId, {
            from: user.status,
            to: status,
            email: user.email,
        });
        const statusLabelVi = {
            active: 'đang hoạt động',
            locked: 'đã khóa',
            inactive: 'ngừng hoạt động',
        }[status] || status;
        await safeCreateNotification(userId, {
            title: status === 'locked' ? 'Tài khoản đã bị khóa' : 'Trạng thái tài khoản đã được cập nhật',
            message: status === 'locked'
                ? 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên nếu cần hỗ trợ.'
                : `Tài khoản của bạn đã được chuyển sang trạng thái ${statusLabelVi}.`,
            type: status === 'locked' ? 'warning' : 'system',
            link: '/',
        });

        res.json({
            success: true,
            message: status === 'locked' ? 'Đã khóa tài khoản.' : 'Đã cập nhật trạng thái tài khoản.',
            data: { ...user, status },
        });
    } catch (error) {
        next(error);
    }
};

exports.createUser = async (req, res, next) => {
    try {
        const {
            role,
            name,
            email,
            student_code,
            studentCode,
            cohort_class,
            cohortClass,
            department,
            password: inputPassword,
        } = req.body;

        if (role === 'student') {
            return res.status(400).json({
                message: 'Tài khoản Sinh viên được hệ thống tự động khởi tạo và đồng bộ khi thêm hoặc nạp danh sách sinh viên vào Lớp học phần. Vui lòng thực hiện tại mục Lớp học phần.',
            });
        }

        const effectiveStudentCode = (student_code || studentCode || '').trim().toUpperCase() || null;
        const effectiveCohortClass = (cohort_class || cohortClass || '').trim().toUpperCase() || null;
        const normalizedEmail = String(email || '').trim().toLowerCase();

        const [existingEmail] = await db.query('SELECT id FROM users WHERE LOWER(email) = ?', [normalizedEmail]);
        if (existingEmail.length > 0) {
            return res.status(409).json({ message: 'Email đã được sử dụng bởi tài khoản khác.' });
        }

        if (effectiveStudentCode) {
            const [existingCode] = await db.query('SELECT id FROM users WHERE UPPER(student_code) = ?', [effectiveStudentCode]);
            if (existingCode.length > 0) {
                return res.status(409).json({ message: 'Mã số sinh viên (MSSV) đã tồn tại.' });
            }
        }

        const plainPassword = inputPassword && inputPassword.trim()
            ? inputPassword.trim()
            : `KhaoThi@${crypto.randomBytes(3).toString('hex')}`;

        const hashedPassword = await bcrypt.hash(plainPassword, 10);
        const adminId = req.user.id;

        const [result] = await db.query(
            `INSERT INTO users
                (name, email, password, role, status, student_code, cohort_class, must_change_password, email_verified_at, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'active', ?, ?, TRUE, NOW(), ?, NOW(), NOW())
             RETURNING id, name, email, role, status, student_code, cohort_class, must_change_password, created_at`,
            [name.trim(), normalizedEmail, hashedPassword, role, effectiveStudentCode, effectiveCohortClass, adminId]
        );

        const newUserId = Array.isArray(result) && result[0] ? result[0].id : result.insertId;

        if (role === 'teacher') {
            await db.query(
                `INSERT INTO teacher_profiles (user_id, department)
                 VALUES (?, ?)
                 ON CONFLICT (user_id) DO UPDATE SET department = EXCLUDED.department`,
                [newUserId, department ? department.trim() : null]
            );
        } else if (role === 'student') {
            await db.query(
                `INSERT INTO student_profiles (user_id)
                 VALUES (?)
                 ON CONFLICT (user_id) DO NOTHING`,
                [newUserId]
            );
        }

        await logActivity(req, 'admin_created_user', 'user', newUserId, {
            role,
            email: normalizedEmail,
            student_code: effectiveStudentCode,
        });

        res.status(201).json({
            success: true,
            message: `Tạo tài khoản ${role === 'teacher' ? 'Giảng viên' : 'Sinh viên'} thành công.`,
            user: {
                id: newUserId,
                name: name.trim(),
                email: normalizedEmail,
                role,
                student_code: effectiveStudentCode,
                cohort_class: effectiveCohortClass,
                must_change_password: true,
            },
            temporaryPassword: plainPassword,
        });
    } catch (error) {
        next(error);
    }
};

exports.resetUserPassword = async (req, res, next) => {
    try {
        const userId = Number(req.params.id);
        const { password: inputPassword } = req.body || {};

        const user = await usersService.getUserBasic(userId);
        if (!user) {
            return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
        }
        if (user.role === 'admin') {
            return res.status(400).json({ message: 'Không thể reset mật khẩu tài khoản quản trị viên tại đây.' });
        }

        const plainPassword = inputPassword && inputPassword.trim()
            ? inputPassword.trim()
            : `KhaoThi#${crypto.randomBytes(3).toString('hex')}`;

        const hashedPassword = await bcrypt.hash(plainPassword, 10);

        await db.query(
            'UPDATE users SET password = ?, must_change_password = TRUE, token_version = token_version + 1, updated_at = NOW() WHERE id = ?',
            [hashedPassword, userId]
        );

        await authSessionService.revokeUserSessions(userId);

        await logActivity(req, 'admin_reset_user_password', 'user', userId, {
            email: user.email,
            role: user.role,
        });

        res.json({
            success: true,
            message: `Đặt lại mật khẩu cho tài khoản ${user.name} thành công.`,
            temporaryPassword: plainPassword,
            must_change_password: true,
        });
    } catch (error) {
        next(error);
    }
};

exports.downloadStudentTemplate = async (req, res, next) => {
    try {
        const workbook = await studentBatchExcelService.generateTemplateWorkbook();
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="Mau_Admin_Cap_Tai_Khoan_Sinh_Vien_DAU.xlsx"');
        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        next(err);
    }
};

exports.previewStudentImport = async (req, res, next) => {
    try {
        const fileBuffer = await studentBatchExcelService.readBatchBuffer(req);
        const result = await studentBatchExcelService.parseAndPreviewStudents(fileBuffer);
        res.json(result);
    } catch (err) {
        next(err);
    }
};

exports.executeStudentImport = async (req, res, next) => {
    try {
        const { rows, onConflict, defaultCohortClass } = req.body;
        const result = await studentBatchExcelService.executeBatchImport(
            { rows, onConflict, defaultCohortClass },
            req.user.id
        );
        await logActivity(req, 'admin_batch_import_students', 'users', req.user.id, {
            createdCount: result.stats.createdCount,
            updatedCount: result.stats.updatedCount,
            total: result.stats.total,
        });
        res.json(result);
    } catch (err) {
        next(err);
    }
};

exports.exportStudentVouchers = async (req, res, next) => {
    try {
        const { credentials, title, cohortClass } = req.body;
        const workbook = await studentBatchExcelService.generateAccountVouchersWorkbook(credentials, {
            title,
            adminName: req.user.name,
            cohortClass,
        });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="Phieu_cap_tai_khoan_sinh_vien.xlsx"');
        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        next(err);
    }
};

exports.downloadTeacherTemplate = async (req, res, next) => {
    try {
        const workbook = await teacherBatchExcelService.generateTeacherTemplateWorkbook();
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="Mau_Admin_Cap_Tai_Khoan_Giang_Vien_DAU.xlsx"');
        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        next(err);
    }
};

exports.previewTeacherImport = async (req, res, next) => {
    try {
        const fileBuffer = await teacherBatchExcelService.readBatchBuffer(req);
        const result = await teacherBatchExcelService.parseAndPreviewTeachers(fileBuffer);
        res.json(result);
    } catch (err) {
        next(err);
    }
};

exports.executeTeacherImport = async (req, res, next) => {
    try {
        const { rows, onConflict, defaultDepartment } = req.body;
        const result = await teacherBatchExcelService.executeTeacherBatchImport(
            { rows, onConflict, defaultDepartment },
            req.user.id
        );
        await logActivity(req, 'admin_batch_import_teachers', 'users', req.user.id, {
            createdCount: result.stats.createdCount,
            updatedCount: result.stats.updatedCount,
            total: result.stats.total,
        });
        res.json(result);
    } catch (err) {
        next(err);
    }
};

exports.exportTeacherVouchers = async (req, res, next) => {
    try {
        const { credentials, title, department } = req.body;
        const workbook = await teacherBatchExcelService.generateTeacherVouchersWorkbook(credentials, {
            title,
            adminName: req.user.name,
            department,
        });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="Phieu_cap_tai_khoan_giang_vien.xlsx"');
        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        next(err);
    }
};
