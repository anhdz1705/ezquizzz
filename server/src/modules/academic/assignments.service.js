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

const VALID_COURSE_ASSIGNMENT_ROLES = new Set(['author', 'reviewer']);

async function purgeLegacyCourseInstructorAssignments() {
    try {
        await db.query(
            `DELETE FROM course_teacher_assignments
             WHERE role NOT IN ('author', 'reviewer')`
        );
        // Không cho phép 1 giảng viên vừa là author vừa là reviewer trên cùng 1 học phần
        await db.query(
            `DELETE FROM course_teacher_assignments a
             USING course_teacher_assignments b
             WHERE a.course_id = b.course_id
               AND a.teacher_id = b.teacher_id
               AND a.id > b.id`
        );
    } catch (err) {
        console.warn('purgeLegacyCourseInstructorAssignments warning:', err.message);
    }
}

/**
 * Lấy danh sách phân công giảng viên biên soạn & phản biện ngân hàng đề cho một học phần.
 */
async function listCourseAssignments(courseId, semesterId = null) {
    await purgeLegacyCourseInstructorAssignments();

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
                  AND cc.semester_id = cta.semester_id) AS classes_count,
               (SELECT COUNT(*) FROM questions q
                WHERE q.course_id = cta.course_id
                  AND q.created_by = cta.teacher_id
                  AND q.status != 'inactive') AS authored_questions_count,
               (SELECT COUNT(*) FROM questions q
                WHERE q.course_id = cta.course_id
                  AND q.reviewed_by = cta.teacher_id
                  AND q.status != 'inactive') AS reviewed_questions_count
        FROM course_teacher_assignments cta
        JOIN users u ON u.id = cta.teacher_id
        LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
        JOIN academic_semesters s ON s.id = cta.semester_id
        WHERE cta.course_id = ?
          AND cta.role IN ('author', 'reviewer')
    `;
    const params = [courseId];

    if (semesterId) {
        sql += ' AND cta.semester_id = ?';
        params.push(semesterId);
    }

    sql += ' ORDER BY s.academic_year DESC, u.name ASC, cta.role ASC';

    const [rows] = await db.query(sql, params);
    const seen = new Set();
    const deduplicated = [];
    for (const r of rows) {
        const key = semesterId ? `${r.id}` : `${r.course_id}:${r.teacher_id}:${r.role}`;
        if (seen.has(key)) continue;
        seen.add(key);
        deduplicated.push({
            ...r,
            classes_count: Number(r.classes_count || 0),
            authored_questions_count: Number(r.authored_questions_count || 0),
            reviewed_questions_count: Number(r.reviewed_questions_count || 0),
        });
    }
    return deduplicated;
}

/**
 * Lấy danh sách các học phần được phân công biên soạn / phản biện cho một giảng viên.
 */
async function listTeacherAssignments(teacherId, semesterId = null) {
    await purgeLegacyCourseInstructorAssignments();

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
          AND cta.role IN ('author', 'reviewer')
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
};

/**
 * Phân công giảng viên cho học phần trong học kỳ (Cấp học phần chỉ phân công: author, reviewer).
 * Giảng viên giảng dạy được phân công trực tiếp theo từng Lớp học phần (course_classes.teacher_id).
 */
async function assignTeacherToCourse({ course_id, teacher_id, teacher_ids = null, semester_id, role = 'author', roles = null }) {
    await purgeLegacyCourseInstructorAssignments();

    const rawRoles = Array.isArray(roles) && roles.length > 0
        ? Array.from(new Set(roles.map((r) => String(r || '').trim())))
        : [String(role || 'author').trim()];
    const requestedRoles = rawRoles.filter((r) => VALID_COURSE_ASSIGNMENT_ROLES.has(r));

    if (requestedRoles.length === 0) {
        const error = new Error(
            'Ở cấp Học phần chỉ phân công "Người tạo ngân hàng câu hỏi" (author) và "Người phản biện ngân hàng" (reviewer). Giảng viên giảng dạy được phân công trực tiếp theo từng Lớp học phần.'
        );
        error.statusCode = 400;
        error.code = 'INVALID_COURSE_ASSIGNMENT_ROLE';
        throw error;
    }

    if (requestedRoles.length > 1) {
        const error = new Error(
            'Mỗi giảng viên chỉ được đảm nhận duy nhất 01 vai trò (Người tạo ngân hàng đề hoặc Người phản biện ngân hàng) trên cùng một học phần để đảm bảo độc lập thẩm định.'
        );
        error.statusCode = 400;
        error.code = 'MULTIPLE_ROLES_PER_COURSE_FORBIDDEN';
        throw error;
    }

    const targetTeacherIds = Array.isArray(teacher_ids) && teacher_ids.length > 0
        ? Array.from(new Set(teacher_ids.map((idVal) => Number(idVal)).filter(Boolean)))
        : (teacher_id ? [Number(teacher_id)] : []);

    if (targetTeacherIds.length === 0) {
        const error = new Error('Vui lòng chọn giảng viên để phân công.');
        error.statusCode = 400;
        throw error;
    }

    // 1. Kiểm tra học phần
    const [courses] = await db.query('SELECT id, name, code FROM courses WHERE id = ?', [course_id]);
    if (!courses.length) {
        const error = new Error('Học phần không tồn tại.');
        error.statusCode = 404;
        throw error;
    }

    // 2. Kiểm tra giảng viên
    const [teachers] = await db.query(
        'SELECT id, name, email FROM users WHERE id IN (?) AND role = \'teacher\'',
        [targetTeacherIds]
    );
    if (teachers.length !== targetTeacherIds.length) {
        const error = new Error('Một hoặc nhiều tài khoản được chọn không phải là giảng viên hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    // 3. Kiểm tra hoặc tự động chọn học kỳ hiện hành (Ngân hàng đề cấp học phần dùng chung xuyên suốt các khóa)
    let semesters = [];
    if (semester_id) {
        [semesters] = await db.query('SELECT id, name, is_active FROM academic_semesters WHERE id = ?', [semester_id]);
        if (!semesters.length) {
            const error = new Error('Học kỳ không tồn tại.');
            error.statusCode = 404;
            throw error;
        }
    } else {
        [semesters] = await db.query(
            'SELECT id, name, is_active FROM academic_semesters ORDER BY is_active DESC, id DESC LIMIT 1'
        );
        if (!semesters.length) {
            const error = new Error('Hệ thống chưa có học kỳ nào để ghi nhận phân công.');
            error.statusCode = 400;
            throw error;
        }
    }
    const effectiveSemesterId = semesters[0].id;

    // 4. Kiểm tra trùng vai trò hoặc kiêm nhiệm 2 vai trò (vừa biên soạn vừa phản biện) trên cùng học phần
    const normalizedRole = requestedRoles[0];
    const [existingRows] = await db.query(
        `SELECT id, teacher_id, role
         FROM course_teacher_assignments
         WHERE course_id = ? AND teacher_id IN (?) AND role IN ('author', 'reviewer')`,
        [course_id, targetTeacherIds]
    );

    if (existingRows.length > 0) {
        const conflictRow = existingRows[0];
        const conflictTeacher = teachers.find((t) => Number(t.id) === Number(conflictRow.teacher_id)) || teachers[0];
        const existingRoleLabel = ROLE_LABELS[conflictRow.role] || conflictRow.role;
        const requestedRoleLabel = ROLE_LABELS[normalizedRole] || normalizedRole;

        if (conflictRow.role === normalizedRole) {
            const error = new Error(
                `Giảng viên "${conflictTeacher.name}" đã được phân công nhiệm vụ "${requestedRoleLabel}" trong Hội đồng Ngân hàng đề của học phần [${courses[0].code}].`
            );
            error.statusCode = 409;
            error.code = 'ASSIGNMENT_ALREADY_EXISTS';
            throw error;
        }

        const error = new Error(
            `Giảng viên "${conflictTeacher.name}" đã đảm nhận vai trò "${existingRoleLabel}" của học phần [${courses[0].code}]. Một giảng viên không thể vừa tạo ngân hàng đề vừa phản biện trên cùng một học phần.`
        );
        error.statusCode = 409;
        error.code = 'ASSIGNMENT_ROLE_CONFLICT';
        throw error;
    }

    // 5. Lưu phân công giảng viên theo từng vai trò
    let lastInserted = null;
    let insertedCount = 0;
    for (const tId of targetTeacherIds) {
        for (const r of requestedRoles) {
            const [result] = await db.query(
                `INSERT INTO course_teacher_assignments (course_id, teacher_id, semester_id, role)
                 VALUES (?, ?, ?, ?)
                 ON CONFLICT (course_id, teacher_id, semester_id, role)
                 DO UPDATE SET role = EXCLUDED.role
                 RETURNING *`,
                [course_id, tId, effectiveSemesterId, r]
            );
            lastInserted = Array.isArray(result) && result[0] ? result[0] : { id: result.insertId, role: r };
            insertedCount += 1;
        }
    }

    return {
        ...lastInserted,
        roles: requestedRoles,
        teacherIds: targetTeacherIds,
        insertedCount,
        updatedRole: false,
        teacher: teachers[0],
        teachers,
        course: courses[0],
        semester: semesters[0],
    };
}

/**
 * Lấy tóm tắt các nhiệm vụ chuyên môn được phân công cho giảng viên hiện tại.
 */
async function getTeacherAcademicAssignmentsSummary(userId, userRole = 'teacher') {
    await purgeLegacyCourseInstructorAssignments();
    const isAdmin = userRole === 'admin';
    const [assignments] = await db.query(
        `SELECT cta.id, cta.course_id, cta.teacher_id, cta.semester_id, cta.role, cta.created_at,
                c.code AS course_code, c.name AS course_name, c.credits, c.status AS course_status,
                s.code AS semester_code, s.name AS semester_name, s.academic_year, s.is_active AS semester_active
         FROM course_teacher_assignments cta
         JOIN courses c ON c.id = cta.course_id
         JOIN academic_semesters s ON s.id = cta.semester_id
         WHERE cta.teacher_id = ?
           AND cta.role IN ('author', 'reviewer')
           AND c.status = 'active'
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
        const canAuthor = isAdmin || c.roles.includes('author');
        const canReview = isAdmin || c.roles.includes('reviewer');
        const isInstructor = isAdmin || c.roles.includes('instructor');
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
 * Hủy phân công giảng viên biên soạn / phản biện ngân hàng đề.
 */
async function removeTeacherAssignment(assignmentId) {
    const [rows] = await db.query(
        `SELECT cta.*, c.code AS course_code, c.name AS course_name
         FROM course_teacher_assignments cta
         LEFT JOIN courses c ON c.id = cta.course_id
         WHERE cta.id = ?`,
        [assignmentId]
    );
    if (!rows.length) {
        const error = new Error('Phân công không tồn tại.');
        error.statusCode = 404;
        throw error;
    }

    const target = rows[0];
    await db.query(
        'DELETE FROM course_teacher_assignments WHERE course_id = ? AND teacher_id = ? AND role = ?',
        [target.course_id, target.teacher_id, target.role]
    );
    return {
        success: true,
        message: 'Đã hủy phân công nhiệm vụ ngân hàng đề của giảng viên.',
        removed: {
            id: target.id,
            teacher_id: target.teacher_id,
            course_id: target.course_id,
            course_code: target.course_code || '',
            course_name: target.course_name || '',
            role: target.role,
        },
    };
}

async function listAllCourses(filters = {}) {
    await purgeLegacyCourseInstructorAssignments();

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
            (SELECT COUNT(DISTINCT combined.teacher_id)
             FROM (
                 SELECT cta.teacher_id FROM course_teacher_assignments cta WHERE cta.course_id = c.id AND cta.role IN ('author', 'reviewer')
                 UNION
                 SELECT cc.teacher_id FROM course_classes cc WHERE cc.course_id = c.id AND cc.teacher_id IS NOT NULL
             ) combined) AS teachers_count,
            COALESCE(
                (SELECT json_agg(t_info ORDER BY t_info.teacher_name ASC)
                 FROM (
                     SELECT
                         u.id AS teacher_id,
                         u.name AS teacher_name,
                         u.email AS teacher_email,
                         tp.department AS teacher_department,
                         ARRAY_REMOVE(ARRAY_AGG(DISTINCT role_item.role), NULL) AS roles,
                         COALESCE(
                             (SELECT ARRAY_REMOVE(ARRAY_AGG(DISTINCT cc_list.class_code), NULL)
                              FROM course_classes cc_list
                              WHERE cc_list.course_id = c.id AND cc_list.teacher_id = u.id),
                             ARRAY[]::text[]
                         ) AS class_codes,
                         (SELECT COUNT(*) FROM course_classes cc_cnt WHERE cc_cnt.course_id = c.id AND cc_cnt.teacher_id = u.id) AS class_count
                     FROM (
                         SELECT cta.teacher_id, cta.role
                         FROM course_teacher_assignments cta
                         WHERE cta.course_id = c.id AND cta.role IN ('author', 'reviewer')
                         UNION
                         SELECT cc.teacher_id, 'instructor' AS role
                         FROM course_classes cc
                         WHERE cc.course_id = c.id AND cc.teacher_id IS NOT NULL
                     ) role_item
                     JOIN users u ON u.id = role_item.teacher_id
                     LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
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
