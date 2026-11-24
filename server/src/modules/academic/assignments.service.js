const db = require('../../infrastructure/database/pool');

/**
 * Lấy danh sách giảng viên khả dụng để phân công.
 */
async function getAvailableTeachers() {
    const [rows] = await db.query(
        `SELECT u.id, u.name, u.email, u.avatar, tp.department
         FROM users u
         LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
         WHERE u.role = 'teacher' AND u.status = 'active'
         ORDER BY name ASC`
    );
    return rows;
}

/**
 * Lấy danh sách phân công giảng viên cho một học phần.
 */
async function listCourseAssignments(courseId, semesterId = null) {
    let sql = `
        SELECT cta.*,
               u.name AS teacher_name,
               u.email AS teacher_email,
               u.avatar AS teacher_avatar,
               tp.department AS teacher_department,
               s.code AS semester_code,
               s.name AS semester_name,
               s.academic_year,
               (SELECT COUNT(*) FROM course_classes cc
                WHERE cc.course_id = cta.course_id
                  AND cc.teacher_id = cta.teacher_id
                  AND cc.semester_id = cta.semester_id) AS classes_count
        FROM course_teacher_assignments cta
        JOIN users u ON u.id = cta.teacher_id
        LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
        JOIN academic_semesters s ON s.id = cta.semester_id
        WHERE cta.course_id = ?
    `;
    const params = [courseId];

    if (semesterId) {
        sql += ' AND cta.semester_id = ?';
        params.push(semesterId);
    }

    sql += ' ORDER BY s.academic_year DESC, u.name ASC';

    const [rows] = await db.query(sql, params);
    return rows.map((r) => ({
        ...r,
        classes_count: Number(r.classes_count || 0),
    }));
}

/**
 * Lấy danh sách các học phần được phân công cho một giảng viên.
 */
async function listTeacherAssignments(teacherId, semesterId = null) {
    let sql = `
        SELECT cta.*,
               c.code AS course_code,
               c.name AS course_name,
               c.credits,
               s.code AS semester_code,
               s.name AS semester_name,
               s.academic_year
        FROM course_teacher_assignments cta
        JOIN courses c ON c.id = cta.course_id
        JOIN academic_semesters s ON s.id = cta.semester_id
        WHERE cta.teacher_id = ?
    `;
    const params = [teacherId];

    if (semesterId) {
        sql += ' AND cta.semester_id = ?';
        params.push(semesterId);
    }

    sql += ' ORDER BY s.academic_year DESC, c.code ASC';

    const [rows] = await db.query(sql, params);
    return rows;
}

const ROLE_LABELS = {
    author: 'Người tạo ngân hàng câu hỏi',
    reviewer: 'Người phản biện ngân hàng',
    instructor: 'Giảng viên giảng dạy',
    course_lead: 'Chủ trì học phần',
    primary_instructor: 'Giảng viên phụ trách',
};

/**
 * Phân công giảng viên cho học phần trong học kỳ (Hỗ trợ 3 vai trò chuyên môn: author, reviewer, instructor).
 */
async function assignTeacherToCourse({ course_id, teacher_id, semester_id, role = 'instructor', roles = null }) {
    const requestedRoles = Array.isArray(roles) && roles.length > 0
        ? Array.from(new Set(roles.map((r) => String(r || 'instructor').trim())))
        : [String(role || 'instructor').trim()];
    const normalizedRole = requestedRoles[0] || 'instructor';

    // 1. Kiểm tra học phần
    const [courses] = await db.query('SELECT id, name, code FROM courses WHERE id = ?', [course_id]);
    if (!courses.length) {
        const error = new Error('Học phần không tồn tại.');
        error.statusCode = 404;
        throw error;
    }

    // 2. Kiểm tra giảng viên
    const [teachers] = await db.query('SELECT id, name, email FROM users WHERE id = ? AND role = \'teacher\'', [teacher_id]);
    if (!teachers.length) {
        const error = new Error('Tài khoản được chọn không phải là giảng viên hoặc không tồn tại.');
        error.statusCode = 400;
        throw error;
    }

    // 3. Kiểm tra học kỳ
    const [semesters] = await db.query('SELECT id, name, is_active FROM academic_semesters WHERE id = ?', [semester_id]);
    if (!semesters.length) {
        const error = new Error('Học kỳ không tồn tại.');
        error.statusCode = 404;
        throw error;
    }

    // 4. Kiểm tra phân công trùng lặp theo đúng vai trò
    const [existingRows] = await db.query(
        `SELECT id, role FROM course_teacher_assignments
         WHERE course_id = ? AND teacher_id = ? AND semester_id = ? AND role = ?
         LIMIT 1`,
        [course_id, teacher_id, semester_id, normalizedRole]
    );

    if (existingRows.length > 0 && requestedRoles.length === 1) {
        const roleLabel = ROLE_LABELS[normalizedRole] || normalizedRole;
        const error = new Error(
            `Giảng viên "${teachers[0].name}" đã được phân công nhiệm vụ "${roleLabel}" cho học phần [${courses[0].code}] trong học kỳ "${semesters[0].name}".`
        );
        error.statusCode = 409;
        error.code = 'ASSIGNMENT_ALREADY_EXISTS';
        throw error;
    }

    // 5. Lưu phân công giảng viên theo từng vai trò
    let lastInserted = null;
    for (const r of requestedRoles) {
        const [result] = await db.query(
            `INSERT INTO course_teacher_assignments (course_id, teacher_id, semester_id, role)
             VALUES (?, ?, ?, ?)
             ON CONFLICT (course_id, teacher_id, semester_id, role)
             DO UPDATE SET role = EXCLUDED.role
             RETURNING *`,
            [course_id, teacher_id, semester_id, r]
        );
        lastInserted = Array.isArray(result) && result[0] ? result[0] : { id: result.insertId, role: r };
    }

    return {
        ...lastInserted,
        roles: requestedRoles,
        updatedRole: false,
        teacher: teachers[0],
        course: courses[0],
        semester: semesters[0],
    };
}

/**
 * Lấy tóm tắt các nhiệm vụ chuyên môn được phân công cho giảng viên hiện tại.
 */
async function getTeacherAcademicAssignmentsSummary(userId, userRole = 'teacher') {
    const isAdmin = userRole === 'admin';
    const [assignments] = await db.query(
        `SELECT cta.id, cta.course_id, cta.teacher_id, cta.semester_id, cta.role, cta.created_at,
                c.code AS course_code, c.name AS course_name, c.credits, c.status AS course_status,
                s.code AS semester_code, s.name AS semester_name, s.academic_year, s.is_active AS semester_active
         FROM course_teacher_assignments cta
         JOIN courses c ON c.id = cta.course_id
         JOIN academic_semesters s ON s.id = cta.semester_id
         WHERE cta.teacher_id = ? AND c.status = 'active'
         ORDER BY s.is_active DESC, s.academic_year DESC, c.code ASC`,
        [userId]
    );

    const [classCourses] = await db.query(
        `SELECT DISTINCT cc.course_id, c.code AS course_code, c.name AS course_name, c.credits,
                s.id AS semester_id, s.code AS semester_code, s.name AS semester_name, s.academic_year
         FROM course_classes cc
         JOIN courses c ON c.id = cc.course_id
         JOIN academic_semesters s ON s.id = cc.semester_id
         WHERE cc.teacher_id = ? AND c.status = 'active'`,
        [userId]
    );

    const coursesMap = new Map();
    for (const row of assignments) {
        const cId = Number(row.course_id);
        if (!coursesMap.has(cId)) {
            coursesMap.set(cId, {
                course_id: cId,
                course_code: row.course_code,
                course_name: row.course_name,
                credits: Number(row.credits || 3),
                semester_id: row.semester_id,
                semester_code: row.semester_code,
                semester_name: row.semester_name,
                academic_year: row.academic_year,
                roles: [],
            });
        }
        const entry = coursesMap.get(cId);
        if (!entry.roles.includes(row.role)) {
            entry.roles.push(row.role);
        }
    }

    for (const cls of classCourses) {
        const cId = Number(cls.course_id);
        if (!coursesMap.has(cId)) {
            coursesMap.set(cId, {
                course_id: cId,
                course_code: cls.course_code,
                course_name: cls.course_name,
                credits: Number(cls.credits || 3),
                semester_id: cls.semester_id,
                semester_code: cls.semester_code,
                semester_name: cls.semester_name,
                academic_year: cls.academic_year,
                roles: ['instructor'],
            });
        } else if (!coursesMap.get(cId).roles.includes('instructor')) {
            coursesMap.get(cId).roles.push('instructor');
        }
    }

    const courseAssignments = Array.from(coursesMap.values()).map((c) => {
        const canAuthor = isAdmin
            || c.roles.includes('author')
            || c.roles.includes('course_lead')
            || c.roles.includes('primary_instructor');
        const canReview = isAdmin || c.roles.includes('reviewer');
        const isInstructor = isAdmin
            || c.roles.includes('instructor')
            || c.roles.includes('course_lead')
            || c.roles.includes('primary_instructor');
        return {
            ...c,
            can_author_questions: canAuthor,
            can_review_questions: canReview,
            is_instructor: isInstructor,
        };
    });

    return {
        isAdmin,
        hasAuthorRole: isAdmin || courseAssignments.some((c) => c.can_author_questions),
        hasReviewerRole: isAdmin || courseAssignments.some((c) => c.can_review_questions),
        hasInstructorRole: isAdmin || courseAssignments.some((c) => c.is_instructor),
        courses: courseAssignments,
        rawAssignments: assignments,
    };
}

/**
 * Hủy phân công giảng viên.
 */
async function removeTeacherAssignment(assignmentId) {
    const [rows] = await db.query(
        'SELECT * FROM course_teacher_assignments WHERE id = ?',
        [assignmentId]
    );
    if (!rows.length) {
        const error = new Error('Phân công không tồn tại.');
        error.statusCode = 404;
        throw error;
    }
    const assignment = rows[0];

    // Chỉ chặn hủy phân công giảng dạy (instructor) khi giảng viên đang trực tiếp phụ trách lớp học phần trong học kỳ này
    if (['instructor', 'primary_instructor', 'course_lead'].includes(assignment.role)) {
        const [classes] = await db.query(
            `SELECT COUNT(*) as count FROM course_classes
             WHERE course_id = ? AND teacher_id = ? AND semester_id = ?`,
            [assignment.course_id, assignment.teacher_id, assignment.semester_id]
        );

        if (Number(classes[0]?.count || 0) > 0) {
            const error = new Error('Không thể hủy phân công giảng dạy vì giảng viên đang trực tiếp phụ trách các lớp học phần trong học kỳ này.');
            error.statusCode = 400;
            throw error;
        }
    }

    await db.query('DELETE FROM course_teacher_assignments WHERE id = ?', [assignmentId]);
    return { success: true, message: 'Đã hủy phân công giảng viên.' };
}

async function listAllCourses(filters = {}) {
    let sql = `
        SELECT c.*,
            COALESCE(
                (SELECT s.code FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                (SELECT s.code FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                (SELECT s.code FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
            ) AS academic_term,
            COALESCE(
                (SELECT s.name FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                (SELECT s.name FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                (SELECT s.name FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
            ) AS academic_term_name,
            COALESCE(
                (SELECT s.id FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                (SELECT s.id FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                (SELECT s.id FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
            ) AS semester_id,
            (SELECT COUNT(*) FROM course_clos WHERE course_id = c.id) AS clos_count,
            (SELECT COUNT(*) FROM course_clos WHERE course_id = c.id AND is_active = TRUE) AS active_clo_count,
            (SELECT COUNT(*) FROM assessment_components WHERE course_id = c.id) AS components_count,
            (SELECT COUNT(*) FROM course_classes WHERE course_id = c.id) AS classes_count,
            (SELECT COUNT(DISTINCT teacher_id) FROM course_teacher_assignments WHERE course_id = c.id) AS teachers_count,
            COALESCE(
                (SELECT json_agg(t_info ORDER BY t_info.teacher_name ASC)
                 FROM (
                     SELECT
                         u.id AS teacher_id,
                         u.name AS teacher_name,
                         u.email AS teacher_email,
                         tp.department AS teacher_department,
                         ARRAY_REMOVE(ARRAY_AGG(DISTINCT cta.role), NULL) AS roles,
                         (SELECT COUNT(*) FROM course_classes cc WHERE cc.course_id = c.id AND cc.teacher_id = u.id) AS class_count
                     FROM course_teacher_assignments cta
                     JOIN users u ON u.id = cta.teacher_id
                     LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
                     WHERE cta.course_id = c.id
                     GROUP BY u.id, u.name, u.email, tp.department
                 ) t_info),
                '[]'::json
            ) AS teachers_summary
        FROM courses c
    `;
    const params = [];
    if (filters && filters.status && filters.status !== 'all') {
        sql += ' WHERE c.status = ?';
        params.push(filters.status);
    }
    sql += ' ORDER BY c.status ASC, c.code ASC';

    const [rows] = await db.query(sql, params);
    return rows.map((r) => ({
        ...r,
        credits: Number(r.credits || 3),
        clos_count: Number(r.clos_count ?? r.active_clo_count ?? 0),
        active_clo_count: Number(r.active_clo_count || 0),
        components_count: Number(r.components_count || 0),
        classes_count: Number(r.classes_count || 0),
        teachers_count: Number(r.teachers_count || 0),
        teachers_summary: Array.isArray(r.teachers_summary) ? r.teachers_summary : [],
    }));
}

module.exports = {
    listAllCourses,
    getAvailableTeachers,
    listCourseAssignments,
    listTeacherAssignments,
    assignTeacherToCourse,
    removeTeacherAssignment,
    getTeacherAcademicAssignmentsSummary,
};
