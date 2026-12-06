const db = require('../../infrastructure/database/pool');

const DEFAULT_RUBRIC_FALLBACK = [
    { level: 1, code: 'L1', label: 'Mức 1 - Chưa đạt', min_percent: 0, max_percent: 39.99, tone: 'danger', description: 'Chưa nắm vững kiến thức nền tảng và chưa đáp ứng yêu cầu tối thiểu của chuẩn đầu ra.' },
    { level: 2, code: 'L2', label: 'Mức 2 - Đạt tối thiểu', min_percent: 40, max_percent: 54.99, tone: 'warning', description: 'Nhận biết được kiến thức cơ bản nhưng vận dụng vào bài toán thực tế còn hạn chế.' },
    { level: 3, code: 'L3', label: 'Mức 3 - Đạt chuẩn', min_percent: 55, max_percent: 79.99, tone: 'info', description: 'Hiểu rõ và vận dụng tốt kiến thức của chuẩn đầu ra để giải quyết các bài toán chuẩn.' },
    { level: 4, code: 'L4', label: 'Mức 4 - Xuất sắc', min_percent: 80, max_percent: 100, tone: 'success', description: 'Làm chủ hoàn toàn chuẩn đầu ra, phân tích và giải quyết chính xác các tình huống vận dụng cao.' },
];

function parseRubricLevels(rawLevels) {
    let parsed = rawLevels;
    if (typeof parsed === 'string') {
        try { parsed = JSON.parse(parsed); } catch { parsed = null; }
    }
    return Array.isArray(parsed) && parsed.length >= 2 ? parsed : DEFAULT_RUBRIC_FALLBACK;
}

function parseAssignedRoles(row, teacherId) {
    if (row.user_system_role === 'admin' || Number(row.is_admin) === 1) {
        return ['admin', 'instructor', 'author', 'reviewer'];
    }
    const rolesSet = new Set();
    if (row.assigned_roles_csv) {
        String(row.assigned_roles_csv)
            .split(',')
            .map((r) => r.trim())
            .filter((r) => r === 'author' || r === 'reviewer')
            .forEach((r) => rolesSet.add(r));
    } else if (row.assignment_role && ['author', 'reviewer'].includes(String(row.assignment_role).trim())) {
        rolesSet.add(String(row.assignment_role).trim());
    }
    if (Number(row.teaches_class_count || 0) > 0) {
        rolesSet.add('instructor');
    }
    if (rolesSet.size === 0 && Number(row.created_by) === Number(teacherId)) {
        rolesSet.add('author');
    }
    return Array.from(rolesSet);
}

function computeCoursePermissionsFromRoles(row, teacherId) {
    const isAdmin = row.user_system_role === 'admin' || Number(row.is_admin) === 1;
    const assignedRoles = parseAssignedRoles(row, teacherId);
    const canAuthor = isAdmin || assignedRoles.includes('author');
    const canReview = isAdmin || assignedRoles.includes('reviewer');
    const isInstructor = isAdmin
        || assignedRoles.includes('instructor')
        || Number(row.teaches_class_count || 0) > 0;
    return {
        isAdmin,
        assignedRoles,
        canAuthor,
        canReview,
        isInstructor,
        canManageSyllabus: isAdmin,
    };
}

function computeEffectiveCourseRole(row, teacherId) {
    if (row.user_system_role === 'admin' || Number(row.is_admin) === 1) {
        return 'admin';
    }
    const roles = parseAssignedRoles(row, teacherId);
    if (roles.includes('reviewer') && !roles.includes('author') && !roles.includes('instructor')) {
        return 'reviewer';
    }
    if (roles.includes('author') && !roles.includes('instructor')) {
        return 'author';
    }
    if (roles.length > 0 || Number(row.created_by) === Number(teacherId)) {
        return 'instructor';
    }
    return null;
}

async function ensureTeacherOwnsCourse(teacherId, courseId, connection = db) {
    const [rows] = await connection.query(
        `SELECT c.*,
                u.role AS user_system_role,
                CASE WHEN c.created_by = ? OR u.role = 'admin' THEN 1 ELSE 0 END AS is_owner,
                (SELECT cta.role
                 FROM course_teacher_assignments cta
                 WHERE cta.course_id = c.id AND cta.teacher_id = ?
                 ORDER BY CASE cta.role WHEN 'author' THEN 1 WHEN 'reviewer' THEN 2 ELSE 3 END
                 LIMIT 1) AS assignment_role,
                (SELECT STRING_AGG(DISTINCT cta.role, ',')
                 FROM course_teacher_assignments cta
                 WHERE cta.course_id = c.id AND cta.teacher_id = ?) AS assigned_roles_csv,
                (SELECT COUNT(*)
                 FROM course_classes cc
                 WHERE cc.course_id = c.id AND cc.teacher_id = ?) AS teaches_class_count,
                COALESCE(
                    (SELECT s.code FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id AND cta.teacher_id = ? ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.code FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.code FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.code FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
                ) AS academic_term,
                COALESCE(
                    (SELECT s.name FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id AND cta.teacher_id = ? ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.name FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.name FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.name FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
                ) AS academic_term_name,
                COALESCE(
                    (SELECT s.id FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id AND cta.teacher_id = ? ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.id FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.id FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.id FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
                ) AS semester_id
         FROM courses c
         LEFT JOIN users u ON u.id = ?
         WHERE c.id = ? AND (
             c.created_by = ?
             OR u.role = 'admin'
             OR EXISTS (
                 SELECT 1 FROM course_teacher_assignments cta
                 WHERE cta.course_id = c.id AND cta.teacher_id = ?
             )
             OR EXISTS (
                 SELECT 1 FROM course_classes cc
                 WHERE cc.course_id = c.id AND cc.teacher_id = ?
             )
         )
         LIMIT 1`,
        [teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, courseId, teacherId, teacherId, teacherId]
    );
    if (!rows.length) {
        const error = new Error('Học phần không tồn tại hoặc bạn không có quyền truy cập.');
        error.statusCode = 404;
        error.code = 'COURSE_NOT_FOUND';
        throw error;
    }
    const row = rows[0];
    const effectiveRole = computeEffectiveCourseRole(row, teacherId);
    const perms = computeCoursePermissionsFromRoles(row, teacherId);
    return {
        ...row,
        assignment_role: effectiveRole || 'instructor',
        assigned_roles: perms.assignedRoles,
        can_author_questions: perms.canAuthor,
        can_review_questions: perms.canReview,
        is_instructor: perms.isInstructor,
        can_manage_syllabus: perms.canManageSyllabus,
    };
}

async function ensureTeacherCanManageCourseSyllabus(teacherId, courseId, connection = db) {
    const course = await ensureTeacherOwnsCourse(teacherId, courseId, connection);
    const isAdmin = course.user_system_role === 'admin' || Number(course.is_admin) === 1;
    const isCatalogCreator = Number(course.created_by) === Number(teacherId);
    if (!isAdmin && !isCatalogCreator) {
        const error = new Error(
            'Chỉ Phòng Đào tạo & Khảo thí (Quản trị viên) mới có quyền thiết lập hoặc chỉnh sửa đề cương, Chuẩn đầu ra (CLO) và trọng số học phần.'
        );
        error.statusCode = 403;
        error.code = 'SYLLABUS_MANAGEMENT_FORBIDDEN';
        throw error;
    }
    return course;
}

async function listTeacherCourses(teacherId, filters = {}) {
    let sql = `SELECT c.*,
                u.role AS user_system_role,
                CASE WHEN c.created_by = ? OR u.role = 'admin' THEN 1 ELSE 0 END AS is_owner,
                (SELECT cta.role
                 FROM course_teacher_assignments cta
                 WHERE cta.course_id = c.id AND cta.teacher_id = ?
                 ORDER BY CASE cta.role WHEN 'author' THEN 1 WHEN 'reviewer' THEN 2 ELSE 3 END
                 LIMIT 1) AS assignment_role,
                (SELECT STRING_AGG(DISTINCT cta.role, ',')
                 FROM course_teacher_assignments cta
                 WHERE cta.course_id = c.id AND cta.teacher_id = ?) AS assigned_roles_csv,
                (SELECT COUNT(*)
                 FROM course_classes cc
                 WHERE cc.course_id = c.id AND cc.teacher_id = ?) AS teaches_class_count,
                COALESCE(
                    (SELECT s.code FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id AND cta.teacher_id = ? ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.code FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.code FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.code FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
                ) AS academic_term,
                COALESCE(
                    (SELECT s.name FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id AND cta.teacher_id = ? ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.name FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.name FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.name FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
                ) AS academic_term_name,
                COALESCE(
                    (SELECT s.id FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id AND cta.teacher_id = ? ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.id FROM academic_semesters s JOIN course_teacher_assignments cta ON cta.semester_id = s.id WHERE cta.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.id FROM academic_semesters s JOIN course_classes cc ON cc.semester_id = s.id WHERE cc.course_id = c.id ORDER BY s.is_active DESC, s.academic_year DESC LIMIT 1),
                    (SELECT s.id FROM academic_semesters s WHERE s.is_active = TRUE ORDER BY s.academic_year DESC LIMIT 1)
                ) AS semester_id,
                (SELECT COUNT(*) FROM course_clos WHERE course_id = c.id) AS clos_count,
                (SELECT COUNT(*) FROM course_clos WHERE course_id = c.id AND is_active = TRUE) AS active_clo_count,
                (SELECT COUNT(*) FROM assessment_components WHERE course_id = c.id) AS components_count,
                (SELECT COUNT(*) FROM assessment_components WHERE course_id = c.id) AS component_count,
                (SELECT COUNT(*) FROM quizzes WHERE course_id = c.id) AS quiz_count,
                (SELECT COUNT(*) FROM questions WHERE course_id = c.id AND status = 'active') AS question_count
         FROM courses c
         LEFT JOIN users u ON u.id = ?
         WHERE (
             c.created_by = ?
             OR u.role = 'admin'
             OR EXISTS (
                 SELECT 1 FROM course_teacher_assignments cta
                 WHERE cta.course_id = c.id AND cta.teacher_id = ?
             )
             OR EXISTS (
                 SELECT 1 FROM course_classes cc
                 WHERE cc.course_id = c.id AND cc.teacher_id = ?
             )
         )`;
    const params = [teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId];

    if (filters && filters.status) {
        sql += ` AND c.status = ?`;
        params.push(filters.status);
    }

    sql += ` ORDER BY c.status ASC, c.created_at DESC`;

    const [rows] = await db.query(sql, params);

    return rows.map((row) => {
        const effectiveRole = computeEffectiveCourseRole(row, teacherId);
        const perms = computeCoursePermissionsFromRoles(row, teacherId);
        return {
            ...row,
            assignment_role: effectiveRole || 'instructor',
            assigned_roles: perms.assignedRoles,
            can_author_questions: perms.canAuthor,
            can_review_questions: perms.canReview,
            is_instructor: perms.isInstructor,
            can_manage_syllabus: perms.canManageSyllabus,
            credits: Number(row.credits || 3),
            student_threshold: Number(row.student_threshold || 50),
            class_target: Number(row.class_target || 70),
            show_clo_to_students: Boolean(row.show_clo_to_students),
            clos_count: Number(row.clos_count ?? row.active_clo_count ?? 0),
            active_clo_count: Number(row.active_clo_count || 0),
            components_count: Number(row.components_count ?? row.component_count ?? 0),
            component_count: Number(row.component_count || 0),
            quiz_count: Number(row.quiz_count || 0),
            question_count: Number(row.question_count || 0),
        };
    });
}

async function getCourseById(teacherId, courseId) {
    const course = await ensureTeacherOwnsCourse(teacherId, courseId);
    const [clos] = await db.query(
        `SELECT id, course_id, code, description, domain, bloom_level, level_text,
                is_core, threshold, target, quota_easy, quota_medium, quota_hard,
                rubric_levels, sort_order, is_active, created_at, updated_at
         FROM course_clos
         WHERE course_id = ?
         ORDER BY sort_order ASC, code ASC`,
        [courseId]
    );

    try {
        await db.query(
            `ALTER TABLE assessment_components
             ADD COLUMN IF NOT EXISTS is_final_exam BOOLEAN NOT NULL DEFAULT FALSE`
        );
        await db.query(
            `ALTER TABLE assessment_components
             ADD COLUMN IF NOT EXISTS rubric_criteria JSONB DEFAULT NULL`
        );
    } catch {
        // Bỏ qua nếu môi trường chỉ đọc hoặc đã có cột
    }

    const [components] = await db.query(
        `SELECT id, course_id, group_type, name, weight, is_final_exam, rubric_criteria, sort_order, created_at, updated_at
         FROM assessment_components
         WHERE course_id = ?
         ORDER BY sort_order ASC, id ASC`,
        [courseId]
    );

    const componentIds = components.map((cmp) => cmp.id);
    let allocations = [];
    if (componentIds.length > 0) {
        const [allocRows] = await db.query(
            `SELECT a.component_id, a.clo_id, a.percent,
                    c.code AS clo_code, c.description AS clo_description
             FROM component_clo_allocations a
             JOIN course_clos c ON c.id = a.clo_id
             WHERE a.component_id IN (?)
             ORDER BY c.sort_order ASC`,
            [componentIds]
        );
        allocations = allocRows;
    }

    const allocationsByComponent = new Map();
    for (const alloc of allocations) {
        const cmpId = Number(alloc.component_id);
        if (!allocationsByComponent.has(cmpId)) {
            allocationsByComponent.set(cmpId, []);
        }
        allocationsByComponent.get(cmpId).push({
            clo_id: Number(alloc.clo_id),
            clo_code: alloc.clo_code,
            clo_description: alloc.clo_description,
            percent: Number(alloc.percent),
        });
    }

    // Lấy danh sách giảng viên tham gia học phần (Biên soạn, Phản biện ở cấp học phần) và các lớp học phần (Giảng dạy ở cấp lớp)
    const [assignmentRows] = await db.query(
        `SELECT cta.id, cta.teacher_id, cta.role, cta.semester_id,
                u.name AS teacher_name, u.email AS teacher_email, u.avatar AS teacher_avatar,
                tp.department AS teacher_department,
                s.code AS semester_code, s.name AS semester_name
         FROM course_teacher_assignments cta
         JOIN users u ON u.id = cta.teacher_id
         LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
         LEFT JOIN academic_semesters s ON s.id = cta.semester_id
         WHERE cta.course_id = ?
           AND cta.role IN ('author', 'reviewer')
         ORDER BY u.name ASC, cta.role ASC`,
        [courseId]
    );

    const [classRows] = await db.query(
        `SELECT cc.id, cc.class_code, cc.class_name, cc.status, cc.teacher_id, cc.semester_id,
                u.name AS teacher_name, u.email AS teacher_email,
                s.code AS semester_code, s.name AS semester_name,
                (SELECT COUNT(*) FROM class_enrollments ce WHERE ce.class_id = cc.id AND ce.status = 'enrolled') AS student_count
         FROM course_classes cc
         LEFT JOIN users u ON u.id = cc.teacher_id
         LEFT JOIN academic_semesters s ON s.id = cc.semester_id
         WHERE cc.course_id = ?
         ORDER BY cc.class_code ASC`,
        [courseId]
    );

    const teacherTeamMap = new Map();
    for (const a of assignmentRows) {
        const tId = Number(a.teacher_id);
        if (!teacherTeamMap.has(tId)) {
            teacherTeamMap.set(tId, {
                teacher_id: tId,
                teacher_name: a.teacher_name,
                teacher_email: a.teacher_email,
                teacher_department: a.teacher_department || '',
                semester_name: a.semester_name || a.semester_code || '',
                roles: [],
                classes: [],
            });
        }
        const entry = teacherTeamMap.get(tId);
        if (a.role && !entry.roles.includes(a.role)) {
            entry.roles.push(a.role);
        }
    }

    for (const cls of classRows) {
        if (!cls.teacher_id) continue;
        const tId = Number(cls.teacher_id);
        if (!teacherTeamMap.has(tId)) {
            teacherTeamMap.set(tId, {
                teacher_id: tId,
                teacher_name: cls.teacher_name || 'Giảng viên',
                teacher_email: cls.teacher_email || '',
                teacher_department: '',
                semester_name: cls.semester_name || cls.semester_code || '',
                roles: ['instructor'],
                classes: [],
            });
        }
        const entry = teacherTeamMap.get(tId);
        if (!entry.roles.includes('instructor')) {
            entry.roles.push('instructor');
        }
        if (cls.class_code && !entry.classes.includes(cls.class_code)) {
            entry.classes.push(cls.class_code);
        }
    }

    return {
        ...course,
        credits: Number(course.credits || 3),
        student_threshold: Number(course.student_threshold || 50),
        class_target: Number(course.class_target || 70),
        show_clo_to_students: course.show_clo_to_students !== false,
        teacher_team: Array.from(teacherTeamMap.values()),
        course_classes: classRows.map((cls) => ({
            ...cls,
            student_count: Number(cls.student_count || 0),
        })),
        clos: clos.map((clo) => {
            const quotaEasy = Math.max(0, Number(clo.quota_easy || 0));
            const quotaMedium = Math.max(0, Number(clo.quota_medium || 0));
            const quotaHard = Math.max(0, Number(clo.quota_hard || 0));
            return {
                ...clo,
                is_core: Boolean(clo.is_core),
                is_active: Boolean(clo.is_active),
                threshold: clo.threshold !== null ? Number(clo.threshold) : null,
                target: clo.target !== null ? Number(clo.target) : null,
                quota_easy: quotaEasy,
                quota_medium: quotaMedium,
                quota_hard: quotaHard,
                quota_total: quotaEasy + quotaMedium + quotaHard,
                rubric_levels: parseRubricLevels(clo.rubric_levels),
                sort_order: Number(clo.sort_order || 0),
            };
        }),
        components: (() => {
            const {
                normalizeRubricCriteria,
                buildDefaultRubricCriteriaFromClos,
            } = require('./clos.service');
            return components.map((cmp) => {
                const cmpAllocs = allocationsByComponent.get(Number(cmp.id)) || [];
                const normalizedCriteria = normalizeRubricCriteria(cmp.rubric_criteria);
                const effectiveCriteria = normalizedCriteria
                    || buildDefaultRubricCriteriaFromClos(cmpAllocs, clos);
                return {
                    ...cmp,
                    weight: Number(cmp.weight),
                    is_final_exam: Boolean(cmp.is_final_exam),
                    sort_order: Number(cmp.sort_order || 0),
                    allocations: cmpAllocs,
                    rubric_criteria: normalizedCriteria,
                    effective_rubric_criteria: effectiveCriteria,
                };
            });
        })(),
    };
}

async function createCourse(teacherId, data) {
    const code = String(data.code || '').trim().toUpperCase();
    const name = String(data.name || '').trim();
    if (!code) {
        const error = new Error('Mã học phần là bắt buộc.');
        error.statusCode = 400;
        throw error;
    }
    if (!name) {
        const error = new Error('Tên học phần là bắt buộc.');
        error.statusCode = 400;
        throw error;
    }

    const credits = Math.max(1, Math.min(20, Number(data.credits || 3)));
    const studentThreshold = data.student_threshold != null ? Math.max(0, Math.min(100, Number(data.student_threshold))) : 50;
    const classTarget = data.class_target != null ? Math.max(0, Math.min(100, Number(data.class_target))) : 70;
    const aggregationMethod = ['effective_weight', 'equal_components'].includes(data.aggregation_method) ? data.aggregation_method : 'effective_weight';
    const attemptPolicy = ['latest', 'best'].includes(data.attempt_policy) ? data.attempt_policy : 'latest';
    const showCloToStudents = data.show_clo_to_students !== undefined ? Boolean(data.show_clo_to_students) : true;

    // Check duplicate code across institution
    const [existing] = await db.query(
        'SELECT id FROM courses WHERE code = ? LIMIT 1',
        [code]
    );
    if (existing.length) {
        const error = new Error(`Mã học phần "${code}" đã tồn tại trong hệ thống.`);
        error.statusCode = 409;
        error.code = 'COURSE_CODE_DUPLICATE';
        throw error;
    }

    const [result] = await db.query(
        `INSERT INTO courses (
            code, name, name_en, credits, description,
            student_threshold, class_target, aggregation_method, attempt_policy,
            show_clo_to_students, status, created_by
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
        [
            code,
            name,
            String(data.name_en || '').trim() || null,
            credits,
            String(data.description || '').trim() || null,
            studentThreshold,
            classTarget,
            aggregationMethod,
            attemptPolicy,
            Boolean(showCloToStudents),
            teacherId,
        ]
    );

    return getCourseById(teacherId, result.insertId);
}

async function updateCourse(teacherId, courseId, data, userRole = null) {
    const course = await ensureTeacherCanManageCourseSyllabus(teacherId, courseId);
    const isAdmin = userRole === 'admin' || course.user_system_role === 'admin';
    const isCatalogOwner = isAdmin || Number(course.created_by) === Number(teacherId);

    const updates = [];
    const values = [];

    if (isCatalogOwner && data.code !== undefined) {
        const code = String(data.code || '').trim().toUpperCase();
        if (!code) {
            const error = new Error('Mã học phần không được để trống.');
            error.statusCode = 400;
            throw error;
        }
        if (code !== course.code) {
            const [dup] = await db.query(
                'SELECT id FROM courses WHERE code = ? AND id <> ? LIMIT 1',
                [code, courseId]
            );
            if (dup.length) {
                const error = new Error(`Mã học phần "${code}" đã tồn tại trong hệ thống.`);
                error.statusCode = 409;
                error.code = 'COURSE_CODE_DUPLICATE';
                throw error;
            }
        }
        updates.push('code = ?');
        values.push(code);
    }

    if (isCatalogOwner && data.name !== undefined) {
        const name = String(data.name || '').trim();
        if (!name) {
            const error = new Error('Tên học phần không được để trống.');
            error.statusCode = 400;
            throw error;
        }
        updates.push('name = ?');
        values.push(name);
    }

    if (isCatalogOwner && data.name_en !== undefined) {
        updates.push('name_en = ?');
        values.push(String(data.name_en || '').trim() || null);
    }

    if (isCatalogOwner && data.credits !== undefined) {
        const credits = Math.max(1, Math.min(20, Number(data.credits || 3)));
        updates.push('credits = ?');
        values.push(credits);
    }

    if (data.description !== undefined) {
        updates.push('description = ?');
        values.push(String(data.description || '').trim() || null);
    }

    if (data.student_threshold !== undefined) {
        updates.push('student_threshold = ?');
        values.push(Math.max(0, Math.min(100, Number(data.student_threshold))));
    }

    if (data.class_target !== undefined) {
        updates.push('class_target = ?');
        values.push(Math.max(0, Math.min(100, Number(data.class_target))));
    }

    if (data.aggregation_method !== undefined && ['effective_weight', 'equal_components'].includes(data.aggregation_method)) {
        updates.push('aggregation_method = ?');
        values.push(data.aggregation_method);
    }

    if (data.attempt_policy !== undefined && ['latest', 'best'].includes(data.attempt_policy)) {
        updates.push('attempt_policy = ?');
        values.push(data.attempt_policy);
    }

    if (data.show_clo_to_students !== undefined) {
        updates.push('show_clo_to_students = ?');
        values.push(Boolean(data.show_clo_to_students));
    }

    if (isCatalogOwner && data.status !== undefined && ['active', 'archived'].includes(data.status)) {
        updates.push('status = ?');
        values.push(data.status);
    }

    if (!updates.length) {
        return getCourseById(teacherId, courseId);
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(courseId);
    await db.query(
        `UPDATE courses SET ${updates.join(', ')} WHERE id = ?`,
        values
    );

    return getCourseById(teacherId, courseId);
}

async function deleteCourse(userId, courseId, userRole = null, force = false) {
    const isAdmin = userRole === 'admin';
    const course = await ensureTeacherOwnsCourse(userId, courseId);

    if (!isAdmin && Number(course.created_by) !== Number(userId)) {
        const error = new Error('Chỉ người tạo học phần hoặc Quản trị viên mới có quyền xóa học phần này.');
        error.statusCode = 403;
        error.code = 'COURSE_FORBIDDEN';
        throw error;
    }

    // Check all linked entities: quizzes, questions, and course_classes
    const [quizRows] = await db.query(
        `SELECT COUNT(*) AS total FROM quizzes WHERE course_id = ?`,
        [courseId]
    );
    const [questionRows] = await db.query(
        `SELECT COUNT(*) AS total FROM questions WHERE course_id = ?`,
        [courseId]
    );
    const [classRows] = await db.query(
        `SELECT COUNT(*) AS total FROM course_classes WHERE course_id = ?`,
        [courseId]
    );

    const hasQuizzes = Number(quizRows[0]?.total || 0) > 0;
    const hasQuestions = Number(questionRows[0]?.total || 0) > 0;
    const hasClasses = Number(classRows[0]?.total || 0) > 0;
    const hasLinked = hasQuizzes || hasQuestions || hasClasses;

    // Nếu không force và có dữ liệu liên kết: chuyển sang trạng thái archived (Đã khóa)
    if (!force && hasLinked && course.status !== 'archived') {
        const updateSql = isAdmin
            ? `UPDATE courses SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
            : `UPDATE courses SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND created_by = ?`;
        const updateParams = isAdmin ? [courseId] : [courseId, userId];
        await db.query(updateSql, updateParams);

        const reasons = [];
        if (hasClasses) reasons.push(`${classRows[0].total} lớp học phần`);
        if (hasQuestions) reasons.push(`${questionRows[0].total} câu hỏi`);
        if (hasQuizzes) reasons.push(`${quizRows[0].total} đề thi`);

        return {
            archived: true,
            deleted: false,
            message: `Học phần đang liên kết với ${reasons.join(', ')}. Hệ thống đã chuyển sang trạng thái Đã khóa (Lưu trữ) để bảo vệ toàn vẹn dữ liệu.`
        };
    }

    // Dọn dẹp liên kết an toàn trước khi xóa
    await db.query(`UPDATE quizzes SET course_id = NULL WHERE course_id = ?`, [courseId]);
    await db.query(`DELETE FROM course_classes WHERE course_id = ?`, [courseId]);

    // Cascade delete course
    const deleteSql = isAdmin
        ? 'DELETE FROM courses WHERE id = ?'
        : 'DELETE FROM courses WHERE id = ? AND created_by = ?';
    const deleteParams = isAdmin ? [courseId] : [courseId, userId];
    await db.query(deleteSql, deleteParams);
    return {
        deleted: true,
        archived: false,
        message: 'Đã xóa vĩnh viễn học phần khỏi hệ thống thành công.'
    };
}

module.exports = {
    ensureTeacherOwnsCourse,
    ensureTeacherCanManageCourseSyllabus,
    listTeacherCourses,
    getCourseById,
    createCourse,
    updateCourse,
    deleteCourse,
};
