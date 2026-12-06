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
         LEFT JOIN users u ON u.id = cc.teacher_id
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
               (SELECT COUNT(*)
                FROM class_enrollments ce
                WHERE ce.class_id = cc.id
                  AND ce.status = 'enrolled'
                  AND (
                      ce.student_id IS NOT NULL
                      OR EXISTS (
                          SELECT 1 FROM users u
                          WHERE u.role = 'student'
                            AND (LOWER(u.email) = LOWER(ce.email) OR LOWER(COALESCE(u.student_code, '')) = LOWER(ce.student_code))
                      )
                  )) AS linked_students_count
        FROM course_classes cc
        JOIN courses c ON c.id = cc.course_id
        JOIN academic_semesters s ON s.id = cc.semester_id
        LEFT JOIN users u ON u.id = cc.teacher_id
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
        sql += ` AND (
            LOWER(COALESCE(cc.class_code, '')) LIKE ?
            OR LOWER(COALESCE(cc.class_name, '')) LIKE ?
            OR LOWER(COALESCE(cc.room, '')) LIKE ?
            OR LOWER(COALESCE(c.code, '')) LIKE ?
            OR LOWER(COALESCE(c.name, '')) LIKE ?
        )`;
        params.push(term, term, term, term, term);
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
 * Tự động đồng bộ & chữa lành (auto-reconcile) liên kết giữa class_enrollments và users:
 * 1. Nối ce.student_id với tài khoản users đã tồn tại theo email hoặc student_code (khắc phục trường hợp SV đã đổi MK & đã thi nhưng ce.student_id còn NULL).
 * 2. Điền mặc định cohort_class theo mã lớp học phần nếu bị trống.
 * 3. Tự động khởi tạo tài khoản Sv@xxxxxx cho các bản ghi sinh viên cũ chưa có tài khoản trong bảng users.
 */
async function reconcileClassEnrollments(classId, defaultCohortClass = null, actorUserId = null) {
    try {
        // 1. Nối các bản ghi class_enrollments với tài khoản users đã tồn tại theo email hoặc student_code và đồng bộ tên/email gốc
        await db.query(
            `UPDATE class_enrollments ce
             SET student_id = u.id,
                 full_name = COALESCE(NULLIF(TRIM(u.name), ''), ce.full_name),
                 email = COALESCE(NULLIF(TRIM(u.email), ''), ce.email),
                 cohort_class = COALESCE(NULLIF(TRIM(u.cohort_class), ''), NULLIF(TRIM(ce.cohort_class), ''), ?),
                 initial_password = CASE WHEN u.must_change_password = FALSE THEN NULL ELSE ce.initial_password END,
                 updated_at = CURRENT_TIMESTAMP
             FROM users u
             WHERE ce.class_id = ?
               AND u.role = 'student'
               AND (
                   u.id = ce.student_id
                   OR LOWER(u.email) = LOWER(ce.email)
                   OR (u.student_code IS NOT NULL AND TRIM(u.student_code) <> '' AND LOWER(u.student_code) = LOWER(ce.student_code))
               )
               AND (
                   ce.student_id IS DISTINCT FROM u.id
                   OR ce.full_name IS DISTINCT FROM u.name
                   OR LOWER(ce.email) IS DISTINCT FROM LOWER(u.email)
                   OR ce.cohort_class IS NULL
                   OR TRIM(ce.cohort_class) = ''
                   OR (u.must_change_password = FALSE AND ce.initial_password IS NOT NULL)
               )`,
            [defaultCohortClass || null, classId]
        );

        // 2. Điền mặc định cohort_class cho các dòng còn trống
        if (defaultCohortClass) {
            await db.query(
                `UPDATE class_enrollments
                 SET cohort_class = ?
                 WHERE class_id = ? AND (cohort_class IS NULL OR TRIM(cohort_class) = '')`,
                [defaultCohortClass, classId]
            );
        }

        // 3. Đồng bộ ngược student_code và cohort_class sang bảng users nếu tài khoản sinh viên còn thiếu
        await db.query(
            `UPDATE users u
             SET student_code = COALESCE(NULLIF(TRIM(u.student_code), ''), ce.student_code),
                 cohort_class = COALESCE(NULLIF(TRIM(u.cohort_class), ''), ce.cohort_class)
             FROM class_enrollments ce
             WHERE ce.class_id = ?
               AND ce.student_id = u.id
               AND (
                   u.student_code IS NULL OR TRIM(u.student_code) = ''
                   OR u.cohort_class IS NULL OR TRIM(u.cohort_class) = ''
               )`,
            [classId]
        );

        // 4. Kiểm tra các sinh viên trong lớp vẫn chưa có tài khoản users (dữ liệu nạp cũ) để cấp tự động
        const [unlinkedRows] = await db.query(
            `SELECT id, student_code, full_name, email, cohort_class
             FROM class_enrollments
             WHERE class_id = ? AND student_id IS NULL`,
            [classId]
        );

        for (const row of unlinkedRows) {
            const cleanCode = String(row.student_code || '').trim();
            const cleanEmail = (row.email && String(row.email).trim().toLowerCase()) || buildStudentDauEmail(row.full_name, cleanCode);
            const resolvedCohort = (row.cohort_class && String(row.cohort_class).trim()) || defaultCohortClass || null;

            const [existingUsers] = await db.query(
                `SELECT id, must_change_password
                 FROM users
                 WHERE LOWER(email) = LOWER(?) OR (student_code IS NOT NULL AND LOWER(student_code) = LOWER(?))
                 LIMIT 1`,
                [cleanEmail, cleanCode]
            );

            if (existingUsers.length > 0) {
                await db.query(
                    `UPDATE class_enrollments
                     SET student_id = ?,
                         email = COALESCE(NULLIF(TRIM(email), ''), ?),
                         cohort_class = COALESCE(NULLIF(TRIM(cohort_class), ''), ?),
                         initial_password = CASE WHEN ? = FALSE THEN NULL ELSE initial_password END,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE id = ?`,
                    [existingUsers[0].id, cleanEmail, resolvedCohort, Boolean(existingUsers[0].must_change_password), row.id]
                );
            } else if (cleanCode && cleanEmail) {
                const tempPassword = `Sv@${crypto.randomInt(100000, 1000000)}`;
                const hashedPassword = await bcrypt.hash(tempPassword, 10);
                const [created] = await db.query(
                    `INSERT INTO users (name, email, password, role, status, student_code, cohort_class, must_change_password, created_by, email_verified_at)
                     VALUES (?, ?, ?, 'student', 'active', ?, ?, TRUE, ?, CURRENT_TIMESTAMP)
                     RETURNING id`,
                    [row.full_name || cleanCode, cleanEmail, hashedPassword, cleanCode, resolvedCohort, actorUserId || null]
                );
                const newUserId = Array.isArray(created) && created[0] ? created[0].id : created.insertId;
                await db.query(
                    `UPDATE class_enrollments
                     SET student_id = ?,
                         email = COALESCE(NULLIF(TRIM(email), ''), ?),
                         cohort_class = COALESCE(NULLIF(TRIM(cohort_class), ''), ?),
                         initial_password = ?,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE id = ?`,
                    [newUserId, cleanEmail, resolvedCohort, tempPassword, row.id]
                );
            }
        }
    } catch (err) {
        console.error('Lỗi tự động đồng bộ liên kết tài khoản sinh viên lớp học phần:', err.message);
    }
}

/**
 * Lấy chi tiết một lớp học phần.
 */
async function getClassById(classId, userId, userRole) {
    const classRecord = await ensureClassAccess(classId, userId, userRole);
    await reconcileClassEnrollments(classId, classRecord.class_code, userId);

    // Thống kê sinh viên
    const [counts] = await db.query(
        `SELECT COUNT(*) AS total,
                COUNT(CASE WHEN status = 'enrolled' THEN 1 END) AS enrolled_count,
                COUNT(CASE WHEN student_id IS NOT NULL AND status = 'enrolled' THEN 1 END) AS linked_count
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
    const [courses] = await db.query('SELECT id FROM courses WHERE id = ?', [course_id]);
    if (!courses.length) {
        const error = new Error('Học phần không tồn tại.');
        error.statusCode = 404;
        throw error;
    }

    const [semesters] = await db.query('SELECT id FROM academic_semesters WHERE id = ? LIMIT 1', [semester_id]);
    if (!semesters.length) {
        const error = new Error('Học kỳ không tồn tại.');
        error.statusCode = 404;
        throw error;
    }

    // Chỉ Quản trị viên (Phòng Đào tạo & Khảo thí) mới tạo lớp học phần và gán 1 giảng viên giảng dạy cho lớp
    if (userRole !== 'admin') {
        const error = new Error('Chỉ Quản trị viên (Phòng Đào tạo & Khảo thí) mới có quyền mở lớp học phần và phân công giảng viên giảng dạy theo lớp.');
        error.statusCode = 403;
        error.code = 'CLASS_CREATION_ADMIN_ONLY';
        throw error;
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
    const classRecord = await ensureClassAccess(classId, userId, userRole);
    await reconcileClassEnrollments(classId, classRecord.class_code, userId);

    let sql = `
        SELECT ce.*,
               u.id AS linked_user_id,
               u.avatar AS user_avatar,
               u.email_verified_at,
               u.status AS user_status,
               u.must_change_password
        FROM class_enrollments ce
        LEFT JOIN users u ON (
            u.id = ce.student_id
            OR LOWER(u.email) = LOWER(ce.email)
            OR (u.student_code IS NOT NULL AND TRIM(u.student_code) <> '' AND LOWER(u.student_code) = LOWER(ce.student_code))
        )
        WHERE ce.class_id = ?
    `;
    const params = [classId];

    if (status) {
        sql += ' AND ce.status = ?';
        params.push(normalizeEnrollmentStatus(status));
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

function normalizeEnrollmentStatus(val) {
    if (!val || typeof val !== 'string') return 'enrolled';
    const lower = val.trim().toLowerCase();
    if (lower === 'dropped' || lower === 'withdrawn') return 'withdrawn';
    if (lower === 'banned') return 'banned';
    return 'enrolled';
}

function normalizeGender(val) {
    if (!val || typeof val !== 'string') return null;
    const lower = val.trim().toLowerCase();
    if (['nam', 'male', 'm'].includes(lower)) return 'male';
    if (['nữ', 'nu', 'female', 'f'].includes(lower)) return 'female';
    if (['khác', 'khac', 'other'].includes(lower)) return 'other';
    return lower.slice(0, 10);
}

function normalizePersonNameForCompare(name = '') {
    return String(name || '')
        .trim()
        .normalize('NFC')
        .replace(/\s+/g, ' ')
        .toLowerCase();
}

function isSamePersonName(nameA = '', nameB = '') {
    const a = normalizePersonNameForCompare(nameA);
    const b = normalizePersonNameForCompare(nameB);
    if (!a || !b) return false;
    return a === b;
}

/**
 * Tra cứu hồ sơ định danh gốc toàn trường của sinh viên theo MSSV.
 * Đảm bảo 1 MSSV = 1 danh tính duy nhất (Họ tên, Email, Lớp sinh hoạt, Ngày sinh, Giới tính) trên mọi lớp học phần.
 */
async function lookupStudentProfileByCode(studentCode, targetClassId = null) {
    const cleanCode = String(studentCode || '').trim().toUpperCase();
    if (!cleanCode) {
        return { found: false };
    }

    const [[userRows], [enrollmentRows]] = await Promise.all([
        db.query(
            `SELECT id, name, email, student_code, cohort_class, must_change_password, status
             FROM users
             WHERE role = 'student' AND LOWER(COALESCE(student_code, '')) = LOWER(?)
             LIMIT 1`,
            [cleanCode]
        ),
        db.query(
            `SELECT ce.id, ce.class_id, ce.student_id, ce.student_code, ce.full_name, ce.email,
                    ce.dob, ce.gender, ce.cohort_class, ce.status,
                    cc.class_code, cc.class_name, cc.course_id, cc.semester_id,
                    c.code AS course_code, c.name AS course_name
             FROM class_enrollments ce
             JOIN course_classes cc ON cc.id = ce.class_id
             JOIN courses c ON c.id = cc.course_id
             WHERE LOWER(ce.student_code) = LOWER(?)
             ORDER BY ce.updated_at DESC, ce.id DESC`,
            [cleanCode]
        ),
    ]);

    const user = userRows[0] || null;
    const latestEnrollment = enrollmentRows[0] || null;

    if (!user && !latestEnrollment) {
        return { found: false };
    }

    const canonicalProfile = {
        user_id: user?.id || latestEnrollment?.student_id || null,
        student_code: cleanCode,
        full_name: user?.name || latestEnrollment?.full_name || '',
        email: user?.email || latestEnrollment?.email || buildStudentDauEmail(user?.name || latestEnrollment?.full_name || '', cleanCode),
        cohort_class: user?.cohort_class || latestEnrollment?.cohort_class || '',
        dob: latestEnrollment?.dob ? String(latestEnrollment.dob).slice(0, 10) : '',
        gender: latestEnrollment?.gender || '',
        is_activated: Boolean(user && user.must_change_password === false),
    };

    let alreadyInTargetClass = false;
    let sameCourseConflict = null;

    if (targetClassId) {
        const [targetClasses] = await db.query(
            `SELECT cc.id, cc.class_code, cc.course_id, cc.semester_id, c.code AS course_code, c.name AS course_name
             FROM course_classes cc
             JOIN courses c ON c.id = cc.course_id
             WHERE cc.id = ?
             LIMIT 1`,
            [targetClassId]
        );
        const targetClass = targetClasses[0] || null;
        if (targetClass) {
            for (const en of enrollmentRows) {
                if (Number(en.class_id) === Number(targetClass.id)) {
                    alreadyInTargetClass = true;
                } else if (
                    en.status === 'enrolled'
                    && Number(en.course_id) === Number(targetClass.course_id)
                    && Number(en.semester_id) === Number(targetClass.semester_id)
                ) {
                    sameCourseConflict = {
                        class_id: en.class_id,
                        class_code: en.class_code,
                        class_name: en.class_name,
                        course_code: en.course_code,
                        course_name: en.course_name,
                    };
                }
            }
        }
    }

    return {
        found: true,
        profile: canonicalProfile,
        alreadyInTargetClass,
        sameCourseConflict,
        enrolledClasses: enrollmentRows.map((en) => ({
            class_id: en.class_id,
            class_code: en.class_code,
            course_code: en.course_code,
            course_name: en.course_name,
            status: en.status,
        })),
    };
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
        ban_reason = null,
    } = studentData;

    const cleanCode = String(student_code || '').trim().toUpperCase();
    const inputName = String(full_name || '').trim();

    // 1. Kiểm tra trùng mã sinh viên trong chính lớp này
    const [existing] = await db.query(
        'SELECT id FROM class_enrollments WHERE class_id = ? AND LOWER(student_code) = LOWER(?) LIMIT 1',
        [classId, cleanCode]
    );
    if (existing.length > 0) {
        const error = new Error(`Mã sinh viên "${cleanCode}" đã có trong danh sách lớp này.`);
        error.statusCode = 409;
        error.code = 'STUDENT_ALREADY_ENROLLED';
        throw error;
    }

    // 2. Tra cứu hồ sơ gốc toàn trường của MSSV này để chống xung đột danh tính ("1 MSSV 2 số phận")
    const lookup = await lookupStudentProfileByCode(cleanCode, classId);

    if (lookup.sameCourseConflict) {
        const conflict = lookup.sameCourseConflict;
        const error = new Error(
            `Sinh viên "${lookup.profile.full_name}" (${cleanCode}) hiện đang theo học học phần [${conflict.course_code}] ${conflict.course_name} tại lớp ${conflict.class_code} trong cùng học kỳ này. Một sinh viên không thể đăng ký 2 lớp học phần của cùng một môn trong cùng học kỳ.`
        );
        error.statusCode = 409;
        error.code = 'DUPLICATE_COURSE_ENROLLMENT';
        throw error;
    }

    if (lookup.found && lookup.profile.full_name && !isSamePersonName(inputName, lookup.profile.full_name)) {
        const error = new Error(
            `Xung đột danh tính: Mã sinh viên "${cleanCode}" đã thuộc về sinh viên "${lookup.profile.full_name}" (${lookup.profile.email}) trên hệ thống. Không thể dùng cùng một MSSV cho tên khác ("${inputName}").`
        );
        error.statusCode = 409;
        error.code = 'STUDENT_IDENTITY_CONFLICT';
        throw error;
    }

    // Nếu sinh viên đã tồn tại trên hệ thống, luôn ưu tiên lấy định danh gốc (tên, email, lớp SH, ngày sinh, giới tính)
    const canonicalName = lookup.found && lookup.profile.full_name ? lookup.profile.full_name : inputName;
    const resolvedEmail = lookup.found && lookup.profile.email
        ? lookup.profile.email.trim().toLowerCase()
        : ((email && String(email).trim() ? String(email).trim().toLowerCase() : '') || buildStudentDauEmail(canonicalName, cleanCode));
    const resolvedCohortClass = (lookup.found && lookup.profile.cohort_class)
        ? lookup.profile.cohort_class
        : ((cohort_class && String(cohort_class).trim()) ? String(cohort_class).trim() : (classRecord.class_code || null));
    const resolvedDob = dob || (lookup.found && lookup.profile.dob ? lookup.profile.dob : null);
    const resolvedGender = normalizeGender(gender) || (lookup.found && lookup.profile.gender ? normalizeGender(lookup.profile.gender) : null);

    // Kiểm tra xem Email có đang thuộc về một MSSV khác không
    const [emailConflictUsers] = await db.query(
        `SELECT id, name, student_code
         FROM users
         WHERE LOWER(email) = LOWER(?)
           AND student_code IS NOT NULL
           AND TRIM(student_code) <> ''
           AND LOWER(student_code) <> LOWER(?)
         LIMIT 1`,
        [resolvedEmail, cleanCode]
    );
    if (emailConflictUsers.length > 0) {
        const other = emailConflictUsers[0];
        const error = new Error(
            `Email "${resolvedEmail}" đã thuộc về sinh viên "${other.name}" (MSSV: ${other.student_code}).`
        );
        error.statusCode = 409;
        error.code = 'EMAIL_IDENTITY_CONFLICT';
        throw error;
    }

    // 3. Tìm hoặc khởi tạo tài khoản users cho sinh viên
    let studentId = null;
    let initialPassword = null;
    const [matchedUser] = await db.query(
        'SELECT id, student_code, must_change_password FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(COALESCE(student_code, \'\')) = LOWER(?) LIMIT 1',
        [resolvedEmail, cleanCode]
    );
    if (matchedUser.length > 0) {
        studentId = matchedUser[0].id;
        await db.query(
            `UPDATE users
             SET name = CASE WHEN student_code IS NULL OR TRIM(student_code) = '' THEN ? ELSE name END,
                 student_code = COALESCE(NULLIF(TRIM(student_code), ''), ?),
                 cohort_class = COALESCE(NULLIF(TRIM(cohort_class), ''), ?)
             WHERE id = ?`,
            [canonicalName, cleanCode, resolvedCohortClass, studentId]
        );
    } else {
        // Tự động tạo tài khoản sinh viên (CSPRNG)
        const tempPassword = `Sv@${crypto.randomInt(100000, 1000000)}`;
        const hashedPassword = await bcrypt.hash(tempPassword, 10);
        const [userResult] = await db.query(
            `INSERT INTO users (name, email, password, role, status, student_code, cohort_class, must_change_password, created_by, email_verified_at)
             VALUES (?, ?, ?, 'student', 'active', ?, ?, TRUE, ?, CURRENT_TIMESTAMP)
             RETURNING id`,
            [canonicalName, resolvedEmail, hashedPassword, cleanCode, resolvedCohortClass, userId]
        );
        const createdUser = Array.isArray(userResult) && userResult[0] ? userResult[0] : { id: userResult.insertId };
        studentId = createdUser.id;
        initialPassword = tempPassword;
    }

    if (studentId) {
        await db.query(
            `INSERT INTO student_profiles (user_id, join_date)
             VALUES (?, CURRENT_DATE)
             ON CONFLICT (user_id) DO NOTHING`,
            [studentId]
        );
    }

    const normalizedStatus = normalizeEnrollmentStatus(status);
    const resolvedBanReason = normalizedStatus === 'banned'
        ? (String(ban_reason || '').trim() || null)
        : null;
    const resolvedBannedAt = normalizedStatus === 'banned' ? new Date() : null;

    // 4. Insert sinh viên vào class_enrollments với thông tin định danh thống nhất
    const [result] = await db.query(
        `INSERT INTO class_enrollments
            (class_id, student_id, student_code, full_name, email, dob, gender, cohort_class, status, ban_reason, banned_at, initial_password)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         RETURNING *`,
        [classId, studentId, cleanCode, canonicalName, resolvedEmail, resolvedDob, resolvedGender, resolvedCohortClass, normalizedStatus, resolvedBanReason, resolvedBannedAt, initialPassword]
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
        const nextStatus = normalizeEnrollmentStatus(data.status);
        updates.push('status = ?');
        params.push(nextStatus);
        if (nextStatus === 'banned') {
            if (data.ban_reason !== undefined) {
                updates.push('ban_reason = ?');
                params.push(String(data.ban_reason || '').trim() || null);
            }
            if (rows[0].status !== 'banned') {
                updates.push('banned_at = CURRENT_TIMESTAMP');
            }
        } else {
            updates.push('ban_reason = NULL');
            updates.push('banned_at = NULL');
        }
    } else if (data.ban_reason !== undefined && rows[0].status === 'banned') {
        updates.push('ban_reason = ?');
        params.push(String(data.ban_reason || '').trim() || null);
    }

    if (updates.length > 0) {
        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(enrollmentId);
        await db.query(`UPDATE class_enrollments SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    const [updated] = await db.query('SELECT * FROM class_enrollments WHERE id = ?', [enrollmentId]);
    const updatedRow = updated[0];

    // Đồng bộ thông tin định danh sinh viên vừa sửa sang bảng users VÀ tất cả các lớp học phần khác của cùng MSSV này
    if (updatedRow) {
        const siblingUpdates = [];
        const siblingParams = [];
        if (data.full_name !== undefined && data.full_name.trim()) {
            siblingUpdates.push('full_name = ?');
            siblingParams.push(data.full_name.trim());
        }
        if (data.email !== undefined && data.email.trim()) {
            siblingUpdates.push('email = ?');
            siblingParams.push(data.email.trim().toLowerCase());
        }
        if (data.dob !== undefined) {
            siblingUpdates.push('dob = ?');
            siblingParams.push(data.dob || null);
        }
        if (data.gender !== undefined) {
            siblingUpdates.push('gender = ?');
            siblingParams.push(normalizeGender(data.gender));
        }
        if (data.cohort_class !== undefined && data.cohort_class && data.cohort_class.trim()) {
            siblingUpdates.push('cohort_class = ?');
            siblingParams.push(data.cohort_class.trim());
        }
        if (siblingUpdates.length > 0 && updatedRow.student_code) {
            siblingUpdates.push('updated_at = CURRENT_TIMESTAMP');
            siblingParams.push(updatedRow.student_code, enrollmentId);
            await db.query(
                `UPDATE class_enrollments SET ${siblingUpdates.join(', ')} WHERE LOWER(student_code) = LOWER(?) AND id <> ?`,
                siblingParams
            );
        }

        if (updatedRow.student_id) {
            const userUpdates = [];
            const userParams = [];
            if (data.full_name !== undefined && data.full_name.trim()) {
                userUpdates.push('name = ?');
                userParams.push(data.full_name.trim());
            }
            if (data.cohort_class !== undefined && data.cohort_class && data.cohort_class.trim()) {
                userUpdates.push('cohort_class = ?');
                userParams.push(data.cohort_class.trim());
            }
            if (userUpdates.length > 0) {
                userUpdates.push('updated_at = CURRENT_TIMESTAMP');
                userParams.push(updatedRow.student_id);
                await db.query(`UPDATE users SET ${userUpdates.join(', ')} WHERE id = ? AND role = 'student'`, userParams);
            }
        }
    }

    return {
        ...updatedRow,
        is_linked: Boolean(updatedRow.student_id),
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
    const classRecord = await ensureClassAccess(classId, userId, userRole);
    await reconcileClassEnrollments(classId, classRecord.class_code, userId);

    const [rows] = await db.query(
        `SELECT ce.*,
                u.id AS user_id,
                u.email AS user_email,
                u.name AS user_name,
                u.status AS user_status,
                u.must_change_password
         FROM class_enrollments ce
         LEFT JOIN users u ON (
             u.id = ce.student_id
             OR LOWER(u.email) = LOWER(ce.email)
             OR (u.student_code IS NOT NULL AND TRIM(u.student_code) <> '' AND LOWER(u.student_code) = LOWER(ce.student_code))
         )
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
    const [classes] = await db.query('SELECT id, teacher_id FROM course_classes WHERE id = ?', [classId]);
    if (!classes.length) {
        const error = new Error('Lớp học phần không tồn tại.');
        error.statusCode = 404;
        throw error;
    }
    const previousTeacherId = classes[0].teacher_id ? Number(classes[0].teacher_id) : null;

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

    // 3. Cập nhật teacher_id của lớp (mỗi lớp học phần chỉ có duy nhất 1 giảng viên giảng dạy)
    await db.query(
        `UPDATE course_classes SET teacher_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [newTeacherId, classId]
    );

    const updated = await getClassById(classId, null, 'admin');
    return {
        ...updated,
        previous_teacher_id: previousTeacherId,
    };
}

module.exports = {
    ensureClassAccess,
    reconcileClassEnrollments,
    lookupStudentProfileByCode,
    isSamePersonName,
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
