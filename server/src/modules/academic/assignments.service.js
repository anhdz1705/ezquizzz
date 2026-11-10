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

/**
 * Phân công giảng viên cho học phần trong học kỳ.
 */
async function assignTeacherToCourse({ course_id, teacher_id, semester_id, role = 'primary_instructor' }) {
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

    // 4. Kiểm tra phân công trùng lặp
    const [existingRows] = await db.query(
        `SELECT id, role FROM course_teacher_assignments
         WHERE course_id = ? AND teacher_id = ? AND semester_id = ?
         LIMIT 1`,
        [course_id, teacher_id, semester_id]
    );

    if (existingRows.length > 0 && existingRows[0].role === role) {
        const roleLabel = role === 'course_lead'
            ? 'Chủ nhiệm học phần (course_lead)'
            : 'Giảng viên giảng dạy (instructor)';
        const error = new Error(
            `Giảng viên "${teachers[0].name}" đã được phân công vai trò ${roleLabel} cho học phần [${courses[0].code}] trong học kỳ "${semesters[0].name}".`
        );
        error.statusCode = 409;
        error.code = 'ASSIGNMENT_ALREADY_EXISTS';
        throw error;
    }

    // 5. Upsert phân công (cho phép đổi vai trò nếu khác vai trò cũ)
    const [result] = await db.query(
        `INSERT INTO course_teacher_assignments (course_id, teacher_id, semester_id, role)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (course_id, teacher_id, semester_id)
         DO UPDATE SET role = EXCLUDED.role
         RETURNING *`,
        [course_id, teacher_id, semester_id, role]
    );

    const inserted = Array.isArray(result) && result[0] ? result[0] : { id: result.insertId };
    return {
        ...inserted,
        updatedRole: existingRows.length > 0,
        teacher: teachers[0],
        course: courses[0],
        semester: semesters[0],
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

    // Kiểm tra xem giảng viên có lớp nào đang hoạt động trong học kỳ này của môn này không
    const [classes] = await db.query(
        `SELECT COUNT(*) as count FROM course_classes
         WHERE course_id = ? AND teacher_id = ? AND semester_id = ?`,
        [assignment.course_id, assignment.teacher_id, assignment.semester_id]
    );

    if (Number(classes[0]?.count || 0) > 0) {
        const error = new Error('Không thể hủy phân công vì giảng viên đang trực tiếp phụ trách các lớp học phần trong học kỳ này.');
        error.statusCode = 400;
        throw error;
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
            (SELECT COUNT(DISTINCT teacher_id) FROM course_teacher_assignments WHERE course_id = c.id) AS teachers_count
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
    }));
}

module.exports = {
    listAllCourses,
    getAvailableTeachers,
    listCourseAssignments,
    listTeacherAssignments,
    assignTeacherToCourse,
    removeTeacherAssignment,
};
