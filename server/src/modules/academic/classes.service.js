const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../../infrastructure/database/pool');

/**
 * Kiểm tra quyền hạn của người dùng đối với Lớp học phần.
 */
async function ensureClassAccess(classId, userId, userRole, connection = db) {
    const [rows] = await connection.query(
        `SELECT cc.*,
                c.name AS course_name,
                c.code AS course_code,
                c.credits,
                s.name AS semester_name,
                s.code AS semester_code,
                u.name AS teacher_name,
                u.email AS teacher_email
         FROM course_classes cc
         JOIN courses c ON c.id = cc.course_id
         JOIN academic_semesters s ON s.id = cc.semester_id
         JOIN users u ON u.id = cc.teacher_id
         WHERE cc.id = ?`,
        [classId]
    );

    if (!rows.length) {
        const error = new Error('Lớp học phần không tồn tại.');
        error.statusCode = 404;
        error.code = 'CLASS_NOT_FOUND';
        throw error;
    }

    const classRecord = rows[0];

    // Admin có toàn quyền; Giảng viên phải là người phụ trách lớp
    if (userRole !== 'admin' && Number(classRecord.teacher_id) !== Number(userId)) {
        const error = new Error('Bạn không có quyền quản lý lớp học phần này.');
        error.statusCode = 403;
        error.code = 'FORBIDDEN_CLASS_ACCESS';
        throw error;
    }

    return classRecord;
}

/**
 * Lấy danh sách lớp học phần (theo Giảng viên hoặc Admin).
 */
async function listClasses({ teacherId = null, userRole = 'teacher', semester_id = null, course_id = null, status = null, search = '' } = {}) {
    let sql = `
        SELECT cc.*,
               c.code AS course_code,
               c.name AS course_name,
               c.credits,
               s.code AS semester_code,
               s.name AS semester_name,
               s.academic_year,
               u.name AS teacher_name,
               u.email AS teacher_email,
               (SELECT COUNT(*) FROM class_enrollments ce WHERE ce.class_id = cc.id AND ce.status = 'enrolled') AS student_count,
               (SELECT COUNT(*) FROM class_enrollments ce WHERE ce.class_id = cc.id AND ce.student_id IS NOT NULL AND ce.status = 'enrolled') AS linked_students_count
        FROM course_classes cc
        JOIN courses c ON c.id = cc.course_id
        JOIN academic_semesters s ON s.id = cc.semester_id
        JOIN users u ON u.id = cc.teacher_id
        WHERE 1=1
    `;
    const params = [];

    // Nếu là giảng viên thông thường, bắt buộc lọc theo teacherId
    if (userRole !== 'admin') {
        if (course_id) {
            sql += ` AND (cc.teacher_id = ? OR cc.course_id IN (
                SELECT c.id FROM courses c
                LEFT JOIN course_teacher_assignments cta ON cta.course_id = c.id
                WHERE c.id = ? AND (c.created_by = ? OR cta.teacher_id = ?)
            ))`;
            params.push(teacherId, course_id, teacherId, teacherId);
        } else if (teacherId) {
            sql += ' AND cc.teacher_id = ?';
            params.push(teacherId);
        }
    } else if (teacherId) {
        sql += ' AND cc.teacher_id = ?';
        params.push(teacherId);
    }

    if (semester_id) {
        sql += ' AND cc.semester_id = ?';
        params.push(semester_id);
    }

    if (course_id) {
        sql += ' AND cc.course_id = ?';
        params.push(course_id);
    }

    if (status) {
        sql += ' AND cc.status = ?';
        params.push(status);
    }

    if (search && search.trim()) {
        const term = `%${search.trim().toLowerCase()}%`;
        sql += ' AND (LOWER(cc.class_code) LIKE ? OR LOWER(cc.class_name) LIKE ? OR LOWER(c.code) LIKE ? OR LOWER(c.name) LIKE ?)';
        params.push(term, term, term, term);
    }

    sql += ' ORDER BY s.academic_year DESC, s.code ASC, cc.class_code ASC';

    const [rows] = await db.query(sql, params);
    return rows.map((r) => ({
        ...r,
        credits: Number(r.credits || 3),
        student_count: Number(r.student_count || 0),
        linked_students_count: Number(r.linked_students_count || 0),
    }));
}

/**
 * Lấy chi tiết một lớp học phần.
 */
async function getClassById(classId, userId, userRole) {
    const classRecord = await ensureClassAccess(classId, userId, userRole);

    // Thống kê sinh viên
    const [counts] = await db.query(
        `SELECT COUNT(*) AS total,
                COUNT(CASE WHEN status = 'enrolled' THEN 1 END) AS enrolled_count,
                COUNT(CASE WHEN student_id IS NOT NULL THEN 1 END) AS linked_count
         FROM class_enrollments
         WHERE class_id = ?`,
        [classId]
    );

    return {
        ...classRecord,
        credits: Number(classRecord.credits || 3),
        student_count: Number(counts[0]?.enrolled_count || 0),
        linked_students_count: Number(counts[0]?.linked_count || 0),
        total_records: Number(counts[0]?.total || 0),
    };
}

/**
 * Tạo lớp học phần mới (Giảng viên là người chủ động mở lớp học phần theo phân công).
 */
async function createClass(userId, userRole, data) {
    const {
        course_id,
        semester_id,
        class_code,
        class_name,
        room = null,
        schedule_desc = null,
        teacher_id = null,
    } = data;

    // Giảng viên được phân công: nếu là Admin có thể chỉ định teacher_id; giảng viên tự mở lớp cho mình
    const assignedTeacherId = (userRole === 'admin' && teacher_id) ? teacher_id : userId;

    // 1. Kiểm tra học phần và học kỳ
    const [courses] = await db.query('SELECT * FROM courses WHERE id = ?', [course_id]);
    if (!courses.length) {
        const error = new Error('Học phần không tồn tại.');
        error.statusCode = 404;
        throw error;
    }
    const course = courses[0];

    const [semesters] = await db.query('SELECT id FROM academic_semesters WHERE id = ? LIMIT 1', [semester_id]);
    if (!semesters.length) {
        const error = new Error('Học kỳ không tồn tại.');
        error.statusCode = 404;
        throw error;
    }

    // Giảng viên được tạo lớp học phần khi là người tạo môn hoặc đã được phân công giảng dạy môn học
    if (userRole !== 'admin' && Number(course.created_by) !== Number(userId)) {
        const [assignment] = await db.query(
            `SELECT role, semester_id FROM course_teacher_assignments
             WHERE course_id = ? AND teacher_id = ?
               AND role IN ('instructor', 'primary_instructor', 'course_lead')
             ORDER BY CASE WHEN semester_id = ? THEN 0 ELSE 1 END ASC
             LIMIT 1`,
            [course_id, userId, semester_id]
        );
        if (!assignment.length) {
            const error = new Error('Chỉ Quản trị viên hoặc Giảng viên được phân công giảng dạy học phần này mới có quyền mở lớp học phần.');
            error.statusCode = 403;
            error.code = 'NOT_ASSIGNED_TO_COURSE';
            throw error;
        }
        // Đồng bộ bản ghi phân công cho học kỳ mở lớp nếu trước đó được phân công ở học kỳ khác
        if (Number(assignment[0].semester_id) !== Number(semester_id)) {
            await db.query(
                `INSERT INTO course_teacher_assignments (course_id, teacher_id, semester_id, role)
                 VALUES (?, ?, ?, ?)
                 ON CONFLICT (course_id, teacher_id, semester_id, role) DO NOTHING`,
                [course_id, assignedTeacherId, semester_id, assignment[0].role || 'instructor']
            );
        }
    }

    // 2. Kiểm tra trùng mã lớp trong cùng học phần và học kỳ
    const [existing] = await db.query(
        `SELECT id FROM course_classes
         WHERE course_id = ? AND semester_id = ? AND LOWER(class_code) = LOWER(?)
         LIMIT 1`,
        [course_id, semester_id, class_code.trim()]
    );
    if (existing.length > 0) {
        const error = new Error(`Mã lớp học phần "${class_code}" đã tồn tại trong học phần và học kỳ này.`);
        error.statusCode = 409;
        error.code = 'CLASS_CODE_EXISTS';
        throw error;
    }

    // 3. Insert lớp mới
    const [result] = await db.query(
        `INSERT INTO course_classes
            (course_id, semester_id, teacher_id, class_code, class_name, room, schedule_desc, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active')
         RETURNING *`,
        [course_id, semester_id, assignedTeacherId, class_code.trim(), class_name.trim(), room || null, schedule_desc || null]
    );

    const created = Array.isArray(result) && result[0] ? result[0] : { id: result.insertId };
    return getClassById(created.id, userId, userRole);
}

/**
 * Cập nhật lớp học phần.
 */
async function updateClass(classId, userId, userRole, data) {
    const classRecord = await ensureClassAccess(classId, userId, userRole);

    const updates = [];
    const params = [];

    if (data.class_code !== undefined) {
        const [dup] = await db.query(
            `SELECT id FROM course_classes
             WHERE course_id = ? AND semester_id = ? AND LOWER(class_code) = LOWER(?) AND id <> ?
             LIMIT 1`,
            [classRecord.course_id, classRecord.semester_id, data.class_code.trim(), classId]
        );
        if (dup.length > 0) {
            const error = new Error(`Mã lớp "${data.class_code}" đã được sử dụng trong học phần và học kỳ này.`);
            error.statusCode = 409;
            error.code = 'CLASS_CODE_EXISTS';
            throw error;
        }
        updates.push('class_code = ?');
        params.push(data.class_code.trim());
    }

    if (data.class_name !== undefined) {
        updates.push('class_name = ?');
        params.push(data.class_name.trim());
    }

    if (data.room !== undefined) {
        updates.push('room = ?');
        params.push(data.room || null);
    }

    if (data.schedule_desc !== undefined) {
        updates.push('schedule_desc = ?');
        params.push(data.schedule_desc || null);
    }

    if (data.status !== undefined) {
        updates.push('status = ?');
        params.push(data.status);
    }

    if (userRole === 'admin' && data.teacher_id !== undefined) {
        updates.push('teacher_id = ?');
        params.push(data.teacher_id);
    }

    if (updates.length === 0) {
        return getClassById(classId, userId, userRole);
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(classId);

    await db.query(`UPDATE course_classes SET ${updates.join(', ')} WHERE id = ?`, params);
    return getClassById(classId, userId, userRole);
}

/**
 * Xóa lớp học phần.
 */
async function deleteClass(classId, userId, userRole) {
    const classRecord = await ensureClassAccess(classId, userId, userRole);

    await db.query('DELETE FROM course_classes WHERE id = ?', [classId]);
    return { success: true, message: `Đã xóa lớp học phần ${classRecord.class_code}.` };
}

/**
 * Lấy danh sách sinh viên ghi danh trong lớp.
 */
async function getEnrolledStudents(classId, userId, userRole, { search = '', status = null } = {}) {
    await ensureClassAccess(classId, userId, userRole);

    let sql = `
        SELECT ce.*,
               u.id AS linked_user_id,
               u.avatar AS user_avatar,
               u.email_verified_at,
               u.status AS user_status,
               u.must_change_password
        FROM class_enrollments ce
        LEFT JOIN users u ON u.id = ce.student_id
        WHERE ce.class_id = ?
    `;
    const params = [classId];

    if (status) {
        sql += ' AND ce.status = ?';
        params.push(status);
    }

    if (search && search.trim()) {
        const term = `%${search.trim().toLowerCase()}%`;
        sql += ' AND (LOWER(ce.student_code) LIKE ? OR LOWER(ce.full_name) LIKE ? OR LOWER(ce.email) LIKE ? OR LOWER(ce.cohort_class) LIKE ?)';
        params.push(term, term, term, term);
    }

    sql += ' ORDER BY ce.student_code ASC';

    const [rows] = await db.query(sql, params);
    return rows.map((r) => ({
        ...r,
        is_linked: Boolean(r.linked_user_id),
    }));
}

function normalizeGender(val) {
    if (!val || typeof val !== 'string') return null;
    const lower = val.trim().toLowerCase();
    if (['nam', 'male', 'm'].includes(lower)) return 'male';
    if (['nữ', 'nu', 'female', 'f'].includes(lower)) return 'female';
    if (['khác', 'khac', 'other'].includes(lower)) return 'other';
    return lower.slice(0, 10);
}

function buildStudentDauEmail(fullName = '', studentCode = '') {
    const code = String(studentCode || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const words = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    const rawGivenName = words.length > 0 ? words[words.length - 1] : '';
    const givenName = rawGivenName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    if (givenName && code) {
        return `${givenName}_${code}@dau.edu.vn`;
    }
    if (code) {
        return `${code}@dau.edu.vn`;
    }
    return '';
}

/**
 * Thêm một sinh viên vào danh sách lớp thủ công.
 * Nếu sinh viên chưa có tài khoản, tự động tạo tài khoản với mật khẩu tạm ngẫu nhiên.
 */
async function addStudentToClass(classId, userId, userRole, studentData) {
    const classRecord = await ensureClassAccess(classId, userId, userRole);

    const {
        student_code,
        full_name,
        email,
        dob = null,
        gender = null,
        cohort_class = null,
        status = 'enrolled',
    } = studentData;

    const resolvedEmail = (email && String(email).trim() ? String(email).trim().toLowerCase() : '')
        || buildStudentDauEmail(full_name, student_code);
    const resolvedCohortClass = (cohort_class && String(cohort_class).trim())
        ? String(cohort_class).trim()
        : (classRecord.class_code || null);

    // 1. Kiểm tra trùng mã sinh viên trong lớp
    const [existing] = await db.query(
        'SELECT id FROM class_enrollments WHERE class_id = ? AND LOWER(student_code) = LOWER(?) LIMIT 1',
        [classId, student_code]
    );
    if (existing.length > 0) {
        const error = new Error(`Mã sinh viên "${student_code}" đã có trong danh sách lớp này.`);
        error.statusCode = 409;
        error.code = 'STUDENT_ALREADY_ENROLLED';
        throw error;
    }

    // 2. Tìm xem sinh viên đã có tài khoản trên ezquizzz chưa bằng Email hoặc student_code
    let studentId = null;
    let initialPassword = null;
    const [matchedUser] = await db.query(
        'SELECT id, student_code, must_change_password FROM users WHERE LOWER(email) = LOWER(?) OR student_code = ? LIMIT 1',
        [resolvedEmail, student_code.trim()]
    );
    if (matchedUser.length > 0) {
        studentId = matchedUser[0].id;
    } else {
        // Tự động tạo tài khoản sinh viên (CSPRNG)
        const tempPassword = `Sv@${crypto.randomInt(100000, 1000000)}`;
        const hashedPassword = await bcrypt.hash(tempPassword, 10);
        const [userResult] = await db.query(
            `INSERT INTO users (name, email, password, role, status, student_code, cohort_class, must_change_password, created_by, email_verified_at)
             VALUES (?, ?, ?, 'student', 'active', ?, ?, TRUE, ?, CURRENT_TIMESTAMP)
             RETURNING id`,
            [full_name.trim(), resolvedEmail, hashedPassword, student_code.trim(), resolvedCohortClass, userId]
        );
        const createdUser = Array.isArray(userResult) && userResult[0] ? userResult[0] : { id: userResult.insertId };
        studentId = createdUser.id;
        initialPassword = tempPassword;
    }

    // 3. Insert sinh viên vào class_enrollments
    const [result] = await db.query(
        `INSERT INTO class_enrollments
            (class_id, student_id, student_code, full_name, email, dob, gender, cohort_class, status, initial_password)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         RETURNING *`,
        [classId, studentId, student_code.trim(), full_name.trim(), resolvedEmail, dob || null, normalizeGender(gender), resolvedCohortClass, status, initialPassword]
    );

    const inserted = Array.isArray(result) && result[0] ? result[0] : { id: result.insertId };
    return {
        ...inserted,
        is_linked: Boolean(studentId),
        initial_password: initialPassword,
    };
}

/**
 * Cập nhật thông tin sinh viên trong lớp.
 */
async function updateStudentEnrollment(classId, enrollmentId, userId, userRole, data) {
    await ensureClassAccess(classId, userId, userRole);

    const [rows] = await db.query(
        'SELECT * FROM class_enrollments WHERE id = ? AND class_id = ?',
        [enrollmentId, classId]
    );
    if (!rows.length) {
        const error = new Error('Sinh viên không có trong danh sách lớp.');
        error.statusCode = 404;
        throw error;
    }

    const updates = [];
    const params = [];

    if (data.full_name !== undefined) {
        updates.push('full_name = ?');
        params.push(data.full_name.trim());
    }

    if (data.email !== undefined) {
        updates.push('email = ?');
        params.push(data.email.trim());

        // Cập nhật lại liên kết tài khoản nếu email thay đổi
        const [matchedUser] = await db.query(
            'SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
            [data.email.trim()]
        );
        updates.push('student_id = ?');
        params.push(matchedUser.length > 0 ? matchedUser[0].id : rows[0].student_id);
    }

    if (data.dob !== undefined) {
        updates.push('dob = ?');
        params.push(data.dob || null);
    }

    if (data.gender !== undefined) {
        updates.push('gender = ?');
        params.push(normalizeGender(data.gender));
    }

    if (data.cohort_class !== undefined) {
        updates.push('cohort_class = ?');
        params.push(data.cohort_class || null);
    }

    if (data.status !== undefined) {
        updates.push('status = ?');
        params.push(data.status);
    }

    if (updates.length > 0) {
        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(enrollmentId);
        await db.query(`UPDATE class_enrollments SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    const [updated] = await db.query('SELECT * FROM class_enrollments WHERE id = ?', [enrollmentId]);
    return {
        ...updated[0],
        is_linked: Boolean(updated[0].student_id),
    };
}

/**
 * Xóa sinh viên khỏi lớp học phần.
 */
async function removeStudentFromClass(classId, enrollmentId, userId, userRole) {
    await ensureClassAccess(classId, userId, userRole);

    const [rows] = await db.query(
        'SELECT * FROM class_enrollments WHERE id = ? AND class_id = ?',
        [enrollmentId, classId]
    );
    if (!rows.length) {
        const error = new Error('Sinh viên không tồn tại trong lớp này.');
        error.statusCode = 404;
        throw error;
    }

    await db.query('DELETE FROM class_enrollments WHERE id = ?', [enrollmentId]);
    return { success: true, message: `Đã xóa sinh viên ${rows[0].full_name} (${rows[0].student_code}) khỏi lớp.` };
}

/**
 * Giảng viên phụ trách hỗ trợ truy cập cho sinh viên trong lớp học phần:
 * - Nếu sinh viên CHƯA kích hoạt tài khoản (must_change_password !== false):
 *   Cho phép cấp lại mật khẩu khởi tạo (mode = 'initial_password' / 'auto') HOẶC cấp Mã cứu hộ 1 lần (mode = 'bypass_code').
 * - Nếu sinh viên ĐÃ kích hoạt tài khoản cá nhân dùng chung toàn hệ thống (must_change_password === false):
 *   KHÔNG cho phép giảng viên ghi đè mật khẩu gốc (chặn 403 ACCOUNT_ALREADY_ACTIVATED nếu yêu cầu initial_password);
 *   chỉ cho phép cấp Mã cứu hộ phòng thi 1 lần (6 chữ số, hiệu lực 15 phút, chỉ dùng 1 lần, không làm mất mật khẩu gốc).
 */
async function resetStudentPassword(classId, enrollmentId, userId, userRole, options = {}) {
    await ensureClassAccess(classId, userId, userRole);

    const [rows] = await db.query(
        `SELECT ce.*,
                u.id AS user_id,
                u.email AS user_email,
                u.name AS user_name,
                u.status AS user_status,
                u.must_change_password
         FROM class_enrollments ce
         LEFT JOIN users u ON u.id = ce.student_id
         WHERE ce.id = ? AND ce.class_id = ?`,
        [enrollmentId, classId]
    );

    if (!rows.length) {
        const error = new Error('Sinh viên không tồn tại trong lớp học phần này.');
        error.statusCode = 404;
        throw error;
    }

    const enrollment = rows[0];
    if (enrollment.user_status === 'locked' && userRole !== 'admin') {
        const error = new Error(
            'Tài khoản sinh viên đang bị Quản trị viên khóa. Giảng viên không thể cấp mã cứu hộ hoặc đặt lại mật khẩu cho tài khoản bị khóa.'
        );
        error.statusCode = 403;
        error.code = 'ACCOUNT_LOCKED_BY_ADMIN';
        throw error;
    }
    const isActivated = Boolean(enrollment.user_id && enrollment.must_change_password === false);
    const requestedMode = String(options?.mode || 'auto').trim().toLowerCase();

    // Nếu giảng viên cố tình yêu cầu cấp lại mật khẩu khởi tạo cho tài khoản ĐÃ KÍCH HOẠT -> Chặn 403
    if (isActivated && userRole !== 'admin' && (requestedMode === 'initial_password' || requestedMode === 'auto')) {
        const error = new Error(
            'Sinh viên đã kích hoạt tài khoản cá nhân dùng chung toàn hệ thống. Giảng viên bộ môn không được phép ghi đè mật khẩu gốc; vui lòng cấp Mã cứu hộ phòng thi 1 lần.'
        );
        error.statusCode = 403;
        error.code = 'ACCOUNT_ALREADY_ACTIVATED';
        throw error;
    }

    let targetUserId = enrollment.student_id;

    // Nhánh 1: Cấp Mã cứu hộ phòng thi 1 lần (6 chữ số, hiệu lực 15 phút)
    if (requestedMode === 'bypass_code') {
        if (!targetUserId) {
            const fallbackTempPassword = `Sv@${crypto.randomInt(100000, 1000000)}`;
            const hashedFallback = await bcrypt.hash(fallbackTempPassword, 10);
            const [created] = await db.query(
                `INSERT INTO users (name, email, password, role, status, student_code, cohort_class, must_change_password, created_by, email_verified_at)
                 VALUES (?, ?, ?, 'student', 'active', ?, ?, TRUE, ?, CURRENT_TIMESTAMP)
                 RETURNING id`,
                [enrollment.full_name, enrollment.email, hashedFallback, enrollment.student_code, enrollment.cohort_class, userId]
            );
            targetUserId = Array.isArray(created) && created[0] ? created[0].id : created.insertId;
            await db.query(
                `UPDATE class_enrollments SET student_id = ?, initial_password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                [targetUserId, fallbackTempPassword, enrollmentId]
            );
        }

        const bypassCode = String(crypto.randomInt(100000, 1000000));
        const codeHash = crypto.createHash('sha256').update(bypassCode).digest('hex');
        const expiresInMinutes = 15;
        const expiresAtMs = Date.now() + expiresInMinutes * 60 * 1000;
        const bypassPayload = JSON.stringify({
            h: codeHash,
            exp: expiresAtMs,
            cid: Number(classId),
            by: Number(userId),
        });

        await db.query(
            `UPDATE users
             SET reset_token = ?,
                 status = CASE WHEN status = 'locked' THEN 'locked' ELSE 'active' END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [bypassPayload, targetUserId]
        );

        return {
            success: true,
            mode: 'bypass_code',
            message: `Đã cấp Mã cứu hộ phòng thi 1 lần cho sinh viên ${enrollment.full_name} (${enrollment.student_code}). Mã có hiệu lực trong ${expiresInMinutes} phút và không làm thay đổi mật khẩu gốc.`,
            student: {
                id: enrollmentId,
                student_code: enrollment.student_code,
                full_name: enrollment.full_name,
                email: enrollment.email,
                bypass_code: bypassCode,
                expires_in_minutes: expiresInMinutes,
                expires_at: new Date(expiresAtMs).toISOString(),
                is_activated: isActivated,
            },
        };
    }

    // Nhánh 2: Cấp lại mật khẩu khởi tạo (chỉ dành cho tài khoản CHƯA kích hoạt hoặc Admin)
    const newTempPassword = `Sv@${crypto.randomInt(100000, 1000000)}`;
    const hashedPassword = await bcrypt.hash(newTempPassword, 10);

    if (targetUserId) {
        await db.query(
            `UPDATE users
             SET password = ?,
                 must_change_password = TRUE,
                 reset_token = NULL,
                 status = CASE WHEN status = 'locked' THEN 'locked' ELSE 'active' END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [hashedPassword, targetUserId]
        );
    } else {
        const [created] = await db.query(
            `INSERT INTO users (name, email, password, role, status, student_code, cohort_class, must_change_password, created_by, email_verified_at)
             VALUES (?, ?, ?, 'student', 'active', ?, ?, TRUE, ?, CURRENT_TIMESTAMP)
             RETURNING id`,
            [enrollment.full_name, enrollment.email, hashedPassword, enrollment.student_code, enrollment.cohort_class, userId]
        );
        targetUserId = Array.isArray(created) && created[0] ? created[0].id : created.insertId;
        await db.query(
            `UPDATE class_enrollments SET student_id = ? WHERE id = ?`,
            [targetUserId, enrollmentId]
        );
    }

    // Cập nhật initial_password trong class_enrollments
    await db.query(
        `UPDATE class_enrollments
         SET initial_password = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [newTempPassword, enrollmentId]
    );

    return {
        success: true,
        mode: 'initial_password',
        message: `Đã cấp lại mật khẩu khởi tạo cho sinh viên ${enrollment.full_name} (${enrollment.student_code}).`,
        student: {
            id: enrollmentId,
            student_code: enrollment.student_code,
            full_name: enrollment.full_name,
            email: enrollment.email,
            new_temporary_password: newTempPassword,
            is_activated: false,
        },
    };
}

/**
 * Admin điều chuyển giảng viên phụ trách lớp học phần.
 */
async function reassignClassTeacher(classId, newTeacherId) {
    // 1. Kiểm tra lớp học phần
    const [classes] = await db.query('SELECT * FROM course_classes WHERE id = ?', [classId]);
    if (!classes.length) {
        const error = new Error('Lớp học phần không tồn tại.');
        error.statusCode = 404;
        throw error;
    }
    const classRecord = classes[0];

    // 2. Kiểm tra giảng viên mới
    const [teachers] = await db.query(
        `SELECT id, name, email FROM users WHERE id = ? AND role = 'teacher' AND status = 'active'`,
        [newTeacherId]
    );
    if (!teachers.length) {
        const error = new Error('Giảng viên mới không tồn tại hoặc tài khoản không hoạt động.');
        error.statusCode = 400;
        throw error;
    }

    // 3. Cập nhật teacher_id của lớp
    await db.query(
        `UPDATE course_classes SET teacher_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [newTeacherId, classId]
    );

    // 4. Đảm bảo giảng viên mới có phân công trong học kỳ này cho môn học (vai trò instructor)
    await db.query(
        `INSERT INTO course_teacher_assignments (course_id, teacher_id, semester_id, role)
         VALUES (?, ?, ?, 'instructor')
         ON CONFLICT (course_id, teacher_id, semester_id, role) DO NOTHING`,
        [classRecord.course_id, newTeacherId, classRecord.semester_id]
    );

    return getClassById(classId, null, 'admin');
}

module.exports = {
    ensureClassAccess,
    listClasses,
    getClassById,
    createClass,
    updateClass,
    deleteClass,
    getEnrolledStudents,
    addStudentToClass,
    updateStudentEnrollment,
    removeStudentFromClass,
    resetStudentPassword,
    reassignClassTeacher,
};
