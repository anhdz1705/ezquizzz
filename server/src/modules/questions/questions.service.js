const db = require('../../infrastructure/database/pool');
const aiQuestionService = require('../../infrastructure/ai/aiQuestionService');
const { validateGeneratedQuestions } = require('../../infrastructure/ai/aiQuestionValidator');
const {
    getQuestionQuizIds,
    incrementQuizContentVersions,
} = require('../quizzes/versioning.service');
const { normalizeRubricLevels } = require('../outcomes/clos.service');
const { safeCreateNotifications } = require('../notifications/notifications.service');

/**
 * Questions module service — Course-level & CLO-level Question Bank with Peer Review.
 */

function compactText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

async function getTeacherCoursePermissions(teacherId, courseId, connection = db) {
    if (!courseId) {
        return { isAdmin: false, roles: [], canAuthor: false, canReview: false, canView: false };
    }
    const [rows] = await connection.query(
        `SELECT c.id, c.code, c.name, c.created_by,
                u.role AS user_system_role,
                (SELECT STRING_AGG(DISTINCT cta.role, ',')
                 FROM course_teacher_assignments cta
                 WHERE cta.course_id = c.id AND cta.teacher_id = ?) AS assigned_roles_csv,
                (SELECT COUNT(*)
                 FROM course_classes cc
                 WHERE cc.course_id = c.id AND cc.teacher_id = ?) AS teaches_class_count
         FROM courses c
         LEFT JOIN users u ON u.id = ?
         WHERE c.id = ?
         LIMIT 1`,
        [teacherId, teacherId, teacherId, courseId]
    );
    if (!rows.length) {
        return { isAdmin: false, roles: [], canAuthor: false, canReview: false, canView: false };
    }
    const row = rows[0];
    const isAdmin = row.user_system_role === 'admin';
    const rolesSet = new Set();
    if (isAdmin) {
        rolesSet.add('admin');
        rolesSet.add('author');
        rolesSet.add('reviewer');
        rolesSet.add('instructor');
    }
    if (row.assigned_roles_csv) {
        String(row.assigned_roles_csv)
            .split(',')
            .map((r) => r.trim())
            .filter((r) => r === 'author' || r === 'reviewer')
            .forEach((r) => rolesSet.add(r));
    }
    if (Number(row.teaches_class_count || 0) > 0) {
        rolesSet.add('instructor');
    }
    const isCourseCreator = Number(row.created_by) === Number(teacherId);
    if (rolesSet.size === 0 && isCourseCreator) {
        rolesSet.add('author');
    }
    const roles = Array.from(rolesSet);
    const canAuthor = isAdmin || roles.includes('author');
    const canReview = isAdmin || roles.includes('reviewer');
    const canView = isAdmin || roles.length > 0 || isCourseCreator;

    return {
        isAdmin,
        roles,
        canAuthor,
        canReview,
        canView,
        courseCode: row.code,
        courseName: row.name,
    };
}

async function getTeacherCourseRole(teacherId, courseId, connection = db) {
    const perms = await getTeacherCoursePermissions(teacherId, courseId, connection);
    if (!perms.canView) return null;
    if (perms.isAdmin) return 'admin';
    if (perms.canReview && !perms.canAuthor) return 'reviewer';
    if (perms.canAuthor) return 'author';
    return 'instructor';
}

async function logQuestionAccess(teacherId, courseId, action, ip = null, userAgent = null, connection = db) {
    if (!courseId) return;
    try {
        await connection.query(
            `INSERT INTO question_access_logs (teacher_id, course_id, action, ip_address, user_agent)
             VALUES (?, ?, ?, ?, ?)`,
            [teacherId, courseId, action, ip || null, userAgent ? String(userAgent).slice(0, 500) : null]
        );
    } catch (err) {
        console.warn('logQuestionAccess warning:', err.message);
    }
}

async function ensureTeacherQuestions(teacherId, questionIds = [], connection = db, targetCourseId = null) {
    if (!questionIds.length) return true;
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM questions q
         WHERE q.id IN (?)
           AND q.status != 'inactive'
           AND (? IS NULL OR q.course_id IS NULL OR q.course_id = ?)
           AND (
               q.created_by = ?
               OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
               OR (? IS NOT NULL AND q.course_id = ? AND EXISTS (
                   SELECT 1 FROM course_teacher_assignments cta_target
                   WHERE cta_target.course_id = ? AND cta_target.teacher_id = ?
               ))
               OR EXISTS (
                   SELECT 1 FROM course_teacher_assignments cta
                   WHERE cta.course_id = q.course_id AND cta.teacher_id = ?
               )
               OR EXISTS (
                   SELECT 1 FROM courses c
                   WHERE c.id = q.course_id AND c.created_by = ?
               )
           )`,
        [
            questionIds,
            targetCourseId,
            targetCourseId,
            teacherId,
            teacherId,
            targetCourseId,
            targetCourseId,
            targetCourseId,
            teacherId,
            teacherId,
            teacherId,
        ]
    );

    return Number(rows[0]?.total || 0) === questionIds.length;
}

async function validateApprovedQuizQuestions(questionIds = [], targetCourseId = null, connection = db) {
    if (!questionIds.length) return;

    const [unapprovedRows] = await connection.query(
        `SELECT id, review_status
         FROM questions
         WHERE id IN (?)
           AND COALESCE(review_status, 'approved') != 'approved'
         LIMIT 1`,
        [questionIds]
    );
    if (unapprovedRows.length > 0) {
        const error = new Error('Chỉ được phép đưa các câu hỏi đã thẩm định (Đã duyệt) vào đề thi.');
        error.statusCode = 400;
        error.code = 'UNAPPROVED_QUESTION_IN_QUIZ';
        throw error;
    }

    if (targetCourseId) {
        const [crossCourseRows] = await connection.query(
            `SELECT id, course_id
             FROM questions
             WHERE id IN (?)
               AND course_id IS NOT NULL
               AND course_id != ?
             LIMIT 1`,
            [questionIds, targetCourseId]
        );
        if (crossCourseRows.length > 0) {
            const error = new Error('Danh sách câu hỏi chứa câu hỏi không thuộc học phần của đề thi này.');
            error.statusCode = 400;
            error.code = 'CROSS_COURSE_QUESTION_IN_QUIZ';
            throw error;
        }
    }
}

async function validateQuestionCloIntegrity(teacherId, courseId, cloList, connection = db) {
    if (courseId) {
        const [courseRows] = await connection.query(
            `SELECT c.id FROM courses c
             LEFT JOIN users u ON u.id = ?
             WHERE c.id = ? AND (
                 c.created_by = ?
                 OR u.role = 'admin'
                 OR EXISTS (
                     SELECT 1 FROM course_teacher_assignments cta
                     WHERE cta.course_id = c.id AND cta.teacher_id = ?
                 )
             )
             LIMIT 1`,
            [teacherId, courseId, teacherId, teacherId]
        );
        if (!courseRows.length) {
            const err = new Error('Không tìm thấy học phần hoặc bạn không có quyền truy cập học phần này.');
            err.statusCode = 404;
            throw err;
        }

        if (cloList && cloList.length > 0) {
            const cloIds = cloList.map((c) => c.clo_id);
            const [closRows] = await connection.query(
                `SELECT id FROM course_clos WHERE course_id = ? AND id IN (?)`,
                [courseId, cloIds]
            );
            if (closRows.length !== cloIds.length) {
                const err = new Error('Q-01: Chuẩn đầu ra (CLO) phải thuộc về học phần đã chọn.');
                err.statusCode = 400;
                throw err;
            }

            const totalWeight = cloList.reduce((sum, item) => sum + Number(item.weight || 0), 0);
            if (Math.abs(totalWeight - 100) > 0.05) {
                const err = new Error('Q-01: Tổng trọng số đóng góp của các CLO phải bằng 100%.');
                err.statusCode = 400;
                throw err;
            }
        }
    } else if (cloList && cloList.length > 0) {
        const err = new Error('Cần chọn học phần trước khi gán chuẩn đầu ra (CLO).');
        err.statusCode = 400;
        throw err;
    }
}

function normalizeClosPayload(payload = {}) {
    if (Array.isArray(payload.clos) && payload.clos.length > 0) {
        return payload.clos.map((c) => ({
            clo_id: Number(c.clo_id),
            weight: Number(c.weight || 100),
        }));
    }
    if (payload.clo_id) {
        return [{ clo_id: Number(payload.clo_id), weight: Number(payload.weight || 100) }];
    }
    return [];
}

async function resolveInheritedBloomLevel(cloList = [], fallbackBloomLevel = null, connection = db) {
    const primaryCloId = Number(cloList?.[0]?.clo_id || 0);
    if (primaryCloId > 0) {
        const [rows] = await connection.query(
            'SELECT bloom_level FROM course_clos WHERE id = ? LIMIT 1',
            [primaryCloId]
        );
        if (rows[0]?.bloom_level) {
            return rows[0].bloom_level;
        }
    }
    return fallbackBloomLevel || null;
}

async function listQuestions(
    teacherId,
    {
        search = '',
        category = 'all',
        difficulty = 'all',
        status = 'active',
        review_status = 'all',
        course_id = 'all',
        clo_id = 'all',
        bloom_level = 'all',
    },
    { limit, offset },
    reqContext = {}
) {
    const conds = ["q.status != 'inactive'"];
    const vals = [];

    let isCourseLevel = false;
    let courseRole = null;
    let coursePerms = null;

    if (course_id && course_id !== 'all' && course_id !== 'unassigned') {
        const courseIdNum = Number(course_id);
        coursePerms = await getTeacherCoursePermissions(teacherId, courseIdNum);
        if (!coursePerms.canView) {
            const err = new Error('Bạn không được phân công phụ trách học phần này.');
            err.statusCode = 403;
            throw err;
        }
        if (!coursePerms.isAdmin && !coursePerms.canAuthor && !coursePerms.canReview) {
            const err = new Error('Giảng viên giảng dạy lớp học phần (không thuộc tổ biên soạn hoặc phản biện) không có quyền truy cập ngân hàng câu hỏi và đáp án.');
            err.statusCode = 403;
            err.code = 'QUESTION_BANK_ACCESS_FORBIDDEN';
            throw err;
        }
        courseRole = coursePerms.isAdmin
            ? 'admin'
            : (coursePerms.canReview && !coursePerms.canAuthor ? 'reviewer' : (coursePerms.canAuthor ? 'author' : 'instructor'));

        isCourseLevel = true;
        conds.push('q.course_id = ?');
        vals.push(courseIdNum);
        await logQuestionAccess(teacherId, courseIdNum, 'view_course_bank', reqContext.ip, reqContext.userAgent);

        if (status && status !== 'all' && status !== 'active') {
            conds.push('q.status = ?');
            vals.push(status);
        }
    } else if (course_id === 'unassigned') {
        conds.push('q.created_by = ? AND q.course_id IS NULL');
        vals.push(teacherId);
        if (status && status !== 'all' && status !== 'active') {
            conds.push('q.status = ?');
            vals.push(status);
        }
    } else {
        // course_id === 'all' — tuyệt đối không cho phép GV chỉ đứng lớp (course_classes) xem ngân hàng & đáp án
        conds.push(`(
            q.created_by = ?
            OR (q.course_id IN (
                SELECT cta.course_id FROM course_teacher_assignments cta WHERE cta.teacher_id = ?
            ))
            OR (q.course_id IN (SELECT c.id FROM courses c WHERE c.created_by = ?))
            OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
        )`);
        vals.push(teacherId, teacherId, teacherId, teacherId);

        if (status && status !== 'all' && status !== 'active') {
            conds.push('q.status = ?');
            vals.push(status);
        }
    }

    if (review_status && review_status !== 'all') {
        conds.push("COALESCE(q.review_status, 'approved') = ?");
        vals.push(review_status);
    }

    if (search.trim()) { const kw = `%${search.trim().toLowerCase()}%`; conds.push("LOWER(COALESCE(q.content, '')) LIKE ?"); vals.push(kw); }
    if (category && category !== 'all') { conds.push('q.category_id = ?'); vals.push(category); }
    if (difficulty && difficulty !== 'all') { conds.push('q.difficulty = ?'); vals.push(difficulty); }
    if (clo_id && clo_id !== 'all') {
        if (clo_id === 'unassigned') {
            conds.push('NOT EXISTS (SELECT 1 FROM question_clos qc WHERE qc.question_id = q.id)');
        } else {
            conds.push('EXISTS (SELECT 1 FROM question_clos qc WHERE qc.question_id = q.id AND qc.clo_id = ?)');
            vals.push(Number(clo_id));
        }
    }
    if (bloom_level && bloom_level !== 'all') {
        conds.push('q.bloom_level = ?');
        vals.push(bloom_level);
    }

    const where = conds.join(' AND ');
    const [[countRows], [statsRows], [rows]] = await Promise.all([
        db.query(`SELECT COUNT(*) AS total FROM questions q WHERE ${where}`, vals),
        db.query(
            `SELECT
                COUNT(DISTINCT q.course_id) AS categoryCount,
                COUNT(CASE WHEN q.status = 'draft' THEN 1 END) AS draftCount,
                COUNT(CASE WHEN q.status = 'draft' AND q.created_by = ? THEN 1 END) AS myDraftCount,
                COUNT(CASE WHEN COALESCE(q.review_status, 'approved') = 'approved' THEN 1 END) AS approvedCount,
                COUNT(CASE WHEN q.review_status = 'pending_review' THEN 1 END) AS pendingReviewCount,
                COUNT(CASE WHEN q.review_status = 'needs_revision' THEN 1 END) AS needsRevisionCount,
                COUNT(CASE WHEN q.review_status = 'rejected' THEN 1 END) AS rejectedCount,
                COALESCE(SUM(CASE
                    WHEN (
                        q.question_type = 'fill_blank'
                        AND COALESCE(optionStats.correctCount, 0) < 1
                    )
                    OR (
                        q.question_type = 'multiple_choice'
                        AND (
                            COALESCE(optionStats.optionCount, 0) < 2
                            OR COALESCE(optionStats.correctCount, 0) < 2
                        )
                    )
                    OR (
                        q.question_type IN ('single_choice', 'true_false')
                        AND (
                            COALESCE(optionStats.optionCount, 0) < 2
                            OR COALESCE(optionStats.correctCount, 0) <> 1
                        )
                    )
                    THEN 1 ELSE 0
                END), 0) AS needsCompletion
             FROM questions q
             LEFT JOIN (
                SELECT
                    question_id,
                    COUNT(*) AS optionCount,
                    SUM(CASE WHEN is_correct = TRUE THEN 1 END) AS correctCount
                FROM question_options
                GROUP BY question_id
             ) optionStats ON optionStats.question_id = q.id
             WHERE ${where}`,
            [teacherId, ...vals]
        ),
        db.query(`SELECT q.id, q.content, q.category_id, c.name AS categoryName,
                         c.color AS categoryColor, q.topic, q.difficulty, q.question_type, q.explanation,
                         q.status, COALESCE(q.review_status, 'approved') AS review_status,
                         q.reviewed_by, q.review_comment, q.reviewed_at, q.submitted_for_review_at,
                         q.created_at, q.course_id, q.bloom_level, q.created_by,
                         cr.code AS "courseCode", cr.name AS "courseName",
                         u.name AS "creatorName",
                         rev.name AS "reviewerName",
                         (SELECT COUNT(*) FROM question_options WHERE question_id = q.id) AS optionCount,
                         (SELECT COUNT(*) FROM question_options WHERE question_id = q.id AND is_correct = TRUE) AS correctCount,
                         (SELECT COUNT(*)
                          FROM quiz_questions qq
                          JOIN quizzes quiz ON quiz.id = qq.quiz_id
                          WHERE qq.question_id = q.id
                            AND quiz.status = 'published') AS publishedQuizCount
                  FROM questions q
                  LEFT JOIN quiz_categories c ON c.id = q.category_id
                  LEFT JOIN courses cr ON cr.id = q.course_id
                  LEFT JOIN users u ON u.id = q.created_by
                  LEFT JOIN users rev ON rev.id = q.reviewed_by
                  WHERE ${where}
                  ORDER BY q.created_at DESC
                  LIMIT ? OFFSET ?`, [...vals, limit, offset]),
    ]);

    const total = Number(countRows[0]?.total || 0);
    const statsRow = statsRows[0] || {};

    if (rows.length > 0) {
        const questionIds = rows.map((r) => r.id);
        const [[cloRows], [optRows]] = await Promise.all([
            db.query(
                `SELECT qc.question_id, qc.clo_id, qc.weight, cc.code, cc.description, cc.bloom_level
                 FROM question_clos qc
                 JOIN course_clos cc ON cc.id = qc.clo_id
                 WHERE qc.question_id IN (?)
                 ORDER BY cc.sort_order ASC, cc.id ASC`,
                [questionIds]
            ),
            db.query(
                `SELECT id, question_id, option_text, is_correct
                 FROM question_options
                 WHERE question_id IN (?)
                 ORDER BY id ASC`,
                [questionIds]
            ),
        ]);
        const cloMap = new Map();
        cloRows.forEach((item) => {
            if (!cloMap.has(item.question_id)) cloMap.set(item.question_id, []);
            cloMap.get(item.question_id).push({
                clo_id: item.clo_id,
                code: item.code,
                description: item.description,
                weight: Number(item.weight),
                bloom_level: item.bloom_level,
            });
        });
        const optMap = new Map();
        optRows.forEach((opt) => {
            if (!optMap.has(opt.question_id)) optMap.set(opt.question_id, []);
            optMap.get(opt.question_id).push({
                id: opt.id,
                option_text: opt.option_text,
                is_correct: Boolean(opt.is_correct),
            });
        });
        let allViewIsAdmin = false;
        const courseRolesByCourseId = new Map();
        if (!coursePerms) {
            const [[userRoleRows], [assignRows]] = await Promise.all([
                db.query(`SELECT role FROM users WHERE id = ? LIMIT 1`, [teacherId]),
                db.query(
                    `SELECT course_id, role FROM course_teacher_assignments WHERE teacher_id = ?`,
                    [teacherId]
                ),
            ]);
            allViewIsAdmin = userRoleRows[0]?.role === 'admin';
            assignRows.forEach((ar) => {
                const cId = Number(ar.course_id);
                if (!courseRolesByCourseId.has(cId)) courseRolesByCourseId.set(cId, new Set());
                courseRolesByCourseId.get(cId).add(ar.role);
            });
        }

        rows.forEach((r) => {
            r.clos = cloMap.get(r.id) || [];
            r.clo = r.clos[0] || null;
            r.options = optMap.get(r.id) || [];
            r.is_own = Number(r.created_by) === Number(teacherId);
            if (coursePerms) {
                r.can_edit = coursePerms.canAuthor;
                r.can_review = coursePerms.canReview && (coursePerms.isAdmin || !r.is_own);
            } else if (r.course_id) {
                const roleSet = courseRolesByCourseId.get(Number(r.course_id));
                const rowCanAuthor = allViewIsAdmin || Boolean(roleSet?.has('author'));
                const rowCanReview = allViewIsAdmin || Boolean(roleSet?.has('reviewer'));
                r.can_edit = rowCanAuthor;
                r.can_review = rowCanReview && (allViewIsAdmin || !r.is_own);
            } else {
                r.can_edit = allViewIsAdmin || r.is_own;
                r.can_review = false;
            }
        });
    }

    return {
        rows,
        total,
        stats: {
            categoryCount: Number(statsRow.categoryCount || 0),
            courseCount: Number(statsRow.categoryCount || 0),
            needsCompletion: Number(statsRow.needsCompletion || 0),
            draftCount: 0,
            myDraftCount: 0,
            approvedCount: Number(statsRow.approvedCount || 0),
            pendingReviewCount: Number(statsRow.pendingReviewCount || 0),
            needsRevisionCount: Number(statsRow.needsRevisionCount || 0),
            rejectedCount: Number(statsRow.rejectedCount || 0),
            courseRole: courseRole || (isCourseLevel ? 'instructor' : null),
            canAuthor: coursePerms ? coursePerms.canAuthor : true,
            canReview: coursePerms ? coursePerms.canReview : false,
            assignedRoles: coursePerms ? coursePerms.roles : [],
        },
    };
}

async function getQuestionWithOptions(teacherId, questionId, reqContext = {}) {
    const [qRows] = await db.query(
        `SELECT q.*, c.name AS categoryName, cr.code AS "courseCode", cr.name AS "courseName",
                u.name AS "creatorName"
         FROM questions q
         LEFT JOIN quiz_categories c ON c.id = q.category_id
         LEFT JOIN courses cr ON cr.id = q.course_id
         LEFT JOIN users u ON u.id = q.created_by
         WHERE q.id = ?`,
        [questionId]
    );
    if (!qRows.length) return null;
    const q = qRows[0];

    // Authorization check
    let authorized = false;
    if (Number(q.created_by) === Number(teacherId)) {
        authorized = true;
    } else if (q.course_id) {
        const perms = await getTeacherCoursePermissions(teacherId, q.course_id);
        if (perms.isAdmin || perms.canAuthor || perms.canReview) {
            authorized = true;
        }
    } else {
        const [uRows] = await db.query(`SELECT role FROM users WHERE id = ?`, [teacherId]);
        if (uRows[0]?.role === 'admin') authorized = true;
    }

    if (!authorized) return null;

    if (q.course_id) {
        await logQuestionAccess(teacherId, q.course_id, 'view_question_detail', reqContext.ip, reqContext.userAgent);
    }

    const [options] = await db.query(
        `SELECT id, option_text, is_correct, sort_order
         FROM question_options
         WHERE question_id = ?
         ORDER BY sort_order ASC`,
        [questionId]
    );
    const [cloRows] = await db.query(
        `SELECT qc.clo_id, qc.weight, cc.code, cc.description, cc.bloom_level
         FROM question_clos qc
         JOIN course_clos cc ON cc.id = qc.clo_id
         WHERE qc.question_id = ?
         ORDER BY cc.sort_order ASC, cc.id ASC`,
        [questionId]
    );

    return {
        ...q,
        options,
        clos: cloRows.map((r) => ({
            clo_id: r.clo_id,
            code: r.code,
            description: r.description,
            weight: Number(r.weight),
            bloom_level: r.bloom_level,
        })),
        clo_id: cloRows[0]?.clo_id || null,
        is_own: Number(q.created_by) === Number(teacherId),
    };
}

async function createQuestion(teacherId, {
    content, category_id, topic, difficulty, question_type, explanation, options,
    course_id = null, bloom_level = null, clo_id = null, clos = null, weight = 100,
}) {
    const normalizedCourseId = course_id ? Number(course_id) : null;
    if (!normalizedCourseId) {
        const err = new Error('Vui lòng chọn học phần đào tạo cho câu hỏi.');
        err.statusCode = 400;
        throw err;
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const cloList = normalizeClosPayload({ clo_id, clos, weight });
        const normalizedBloomLevel = await resolveInheritedBloomLevel(cloList, bloom_level, connection);

        const perms = await getTeacherCoursePermissions(teacherId, normalizedCourseId, connection);
        if (!perms.canView) {
            const err = new Error('Bạn không được phân công phụ trách học phần này.');
            err.statusCode = 403;
            throw err;
        }
        if (!perms.canAuthor) {
            const err = new Error('Bạn chưa được phân công nhiệm vụ biên soạn ngân hàng câu hỏi cho học phần này.');
            err.statusCode = 403;
            throw err;
        }
        const initialStatus = 'active';
        const initialReviewStatus = perms.isAdmin ? 'approved' : 'pending_review';

        await validateQuestionCloIntegrity(teacherId, normalizedCourseId, cloList, connection);

        let finalCategoryId = category_id ? Number(category_id) : null;
        if (!finalCategoryId) {
            const [defaultCats] = await connection.query('SELECT id FROM quiz_categories WHERE is_active = TRUE ORDER BY id ASC LIMIT 1');
            if (defaultCats.length > 0) finalCategoryId = defaultCats[0].id;
        }

        const [result] = await connection.query(
            `INSERT INTO questions
                (content, category_id, topic, difficulty, question_type, explanation, created_by, course_id, bloom_level, status, review_status, submitted_for_review_at, reviewed_by, reviewed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?)`,
            [
                content.trim(),
                finalCategoryId,
                topic?.trim() || null,
                difficulty || 'medium',
                question_type || 'single_choice',
                explanation?.trim() || null,
                teacherId,
                normalizedCourseId,
                normalizedBloomLevel,
                initialStatus,
                initialReviewStatus,
                perms.isAdmin ? teacherId : null,
                perms.isAdmin ? new Date() : null,
            ]
        );
        const questionId = result.insertId;
        for (let i = 0; i < options.length; i += 1) {
            await connection.query(
                `INSERT INTO question_options
                    (question_id, option_text, is_correct, sort_order)
                 VALUES (?, ?, ?, ?)`,
                [
                    questionId,
                    options[i].option_text,
                    Boolean(options[i].is_correct),
                    i + 1,
                ]
            );
        }

        if (cloList.length > 0) {
            for (const item of cloList) {
                await connection.query(
                    `INSERT INTO question_clos (question_id, clo_id, weight)
                     VALUES (?, ?, ?)`,
                    [questionId, item.clo_id, item.weight]
                );
            }
        }

        await connection.commit();
        return questionId;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function bulkCreateQuestions(teacherId, categoryId, rawQuestions, topic, { courseId = null } = {}) {
    const maxCount = aiQuestionService.getMaxQuestionCount();
    const questions = validateGeneratedQuestions(rawQuestions || [], maxCount, { maxCount });

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const normalizedCourseId = courseId ? Number(courseId) : null;
        const permCache = new Map();

        const resolveCoursePerms = async (cId) => {
            if (!cId) return null;
            if (permCache.has(cId)) return permCache.get(cId);
            const p = await getTeacherCoursePermissions(teacherId, cId, connection);
            permCache.set(cId, p);
            return p;
        };

        if (normalizedCourseId) {
            const perms = await resolveCoursePerms(normalizedCourseId);
            if (!perms?.canView) {
                const err = new Error('Không tìm thấy học phần hoặc bạn không được phân công giảng dạy học phần này.');
                err.statusCode = 403;
                throw err;
            }
            if (!perms.canAuthor) {
                const err = new Error('Bạn chưa được phân công nhiệm vụ biên soạn ngân hàng câu hỏi cho học phần này.');
                err.statusCode = 403;
                throw err;
            }
        }

        let finalCatId = categoryId ? Number(categoryId) : null;
        if (!finalCatId) {
            const [defaultCats] = await connection.query('SELECT id FROM quiz_categories WHERE is_active = TRUE ORDER BY id ASC LIMIT 1');
            if (defaultCats.length > 0) finalCatId = defaultCats[0].id;
        }

        const questionIds = [];
        for (const question of questions) {
            const questionType = question.questionType || question.question_type || 'single_choice';
            let finalContent = (question.questionText || question.content || '').trim();
            if (question.svgDiagram && !finalContent.includes('<svg') && !finalContent.includes('```svg')) {
                finalContent = `${finalContent}\n\n${question.svgDiagram}`;
            } else if (question.imageUrl && !finalContent.includes(question.imageUrl)) {
                const caption = question.visualHint?.suggestedCaption || 'Hình minh họa';
                finalContent = `${finalContent}\n\n![${caption}](${question.imageUrl})`;
            }

            const qCourseId = Number(question.courseId ?? question.course_id) || normalizedCourseId;
            if (!qCourseId) {
                const err = new Error('Vui lòng chọn học phần đào tạo cho danh sách câu hỏi.');
                err.statusCode = 400;
                throw err;
            }

            const qPerms = await resolveCoursePerms(qCourseId);
            if (!qPerms?.canView) {
                const err = new Error('Không tìm thấy học phần hoặc bạn không được phân công phụ trách học phần này.');
                err.statusCode = 403;
                throw err;
            }
            if (!qPerms.canAuthor) {
                const err = new Error('Bạn chưa được phân công nhiệm vụ biên soạn ngân hàng câu hỏi cho học phần này.');
                err.statusCode = 403;
                throw err;
            }
            const initialStatus = 'active';
            const initialReviewStatus = qPerms.isAdmin ? 'approved' : 'pending_review';
            const cloId = Number(question.cloId ?? question.clo_id);
            const bloomLevel = await resolveInheritedBloomLevel(
                cloId ? [{ clo_id: cloId }] : [],
                question.bloomLevel || question.bloom_level || null,
                connection
            );

            const [result] = await connection.query(
                `INSERT INTO questions (content, category_id, topic, difficulty, question_type, explanation, created_by, course_id, bloom_level, status, review_status, submitted_for_review_at, reviewed_by, reviewed_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?)`,
                [
                    finalContent,
                    finalCatId,
                    compactText(topic || question.topic || ''),
                    question.difficulty || 'medium',
                    questionType,
                    question.explanation || null,
                    teacherId,
                    qCourseId,
                    bloomLevel,
                    initialStatus,
                    initialReviewStatus,
                    qPerms.isAdmin ? teacherId : null,
                    qPerms.isAdmin ? new Date() : null,
                ]
            );

            const questionId = result.insertId;
            questionIds.push(questionId);

            for (let i = 0; i < question.options.length; i += 1) {
                await connection.query(
                    `INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
                     VALUES (?, ?, ?, ?)`,
                    [
                        questionId,
                        question.options[i].optionText,
                        Boolean(question.options[i].isCorrect),
                        i + 1,
                    ]
                );
            }

            if (cloId && qCourseId) {
                await connection.query(
                    `INSERT INTO question_clos (question_id, clo_id, weight)
                     VALUES (?, ?, 100.00)
                     ON CONFLICT DO NOTHING`,
                    [questionId, cloId]
                );
            }
        }

        await connection.commit();
        return questionIds;
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

async function canTeacherEditQuestion(teacherId, questionId, connection = db) {
    const [rows] = await connection.query(
        `SELECT q.id, q.created_by, q.course_id, q.status, q.review_status, q.category_id, q.bloom_level
         FROM questions q
         WHERE q.id = ?`,
        [questionId]
    );
    if (!rows.length) return { allowed: false, statusCode: 404, message: 'Không tìm thấy câu hỏi.' };
    const q = rows[0];

    const [uRows] = await connection.query(`SELECT role FROM users WHERE id = ?`, [teacherId]);
    if (uRows[0]?.role === 'admin') return { allowed: true, isAdmin: true, question: q };

    if (q.course_id) {
        const perms = await getTeacherCoursePermissions(teacherId, q.course_id, connection);
        if (perms.canAuthor) {
            return { allowed: true, isAdmin: false, question: q };
        }
        if (perms.canView) {
            return { allowed: false, statusCode: 403, message: 'Bạn không có quyền chỉnh sửa câu hỏi (chỉ Người tạo ngân hàng câu hỏi mới được phép sửa).' };
        }
        return { allowed: false, statusCode: 403, message: 'Bạn không được phân công phụ trách học phần này.' };
    }

    if (Number(q.created_by) === Number(teacherId)) return { allowed: true, isAdmin: false, question: q };
    return { allowed: false, statusCode: 403, message: 'Bạn không có quyền thao tác trên câu hỏi này.' };
}

async function findOwnQuestion(teacherId, questionId, connection = db) {
    const access = await canTeacherEditQuestion(teacherId, questionId, connection);
    return access.allowed;
}

async function updateQuestion(teacherId, questionId, {
    content, category_id, topic, difficulty, question_type, explanation, options,
    course_id, bloom_level, clo_id, clos, weight,
}) {
    if (course_id !== undefined && !course_id) {
        const err = new Error('Vui lòng chọn học phần đào tạo cho câu hỏi.');
        err.statusCode = 400;
        throw err;
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const access = await canTeacherEditQuestion(teacherId, questionId, connection);
        if (!access.allowed) {
            const err = new Error(access.message);
            err.statusCode = access.statusCode || 403;
            throw err;
        }

        const affectedQuizIds = await getQuestionQuizIds(
            questionId,
            teacherId,
            connection,
            { lock: true }
        );

        const finalCategoryId = category_id ? Number(category_id) : access.question.category_id;
        const shouldResubmitForReview = !access.isAdmin && ['approved', 'needs_revision', 'rejected'].includes(access.question.review_status);
        const nextReviewStatus = shouldResubmitForReview ? 'pending_review' : (access.question.review_status || 'pending_review');
        const hasCourseOrOutcomeChange = (
            course_id !== undefined
            || bloom_level !== undefined
            || clo_id !== undefined
            || clos !== undefined
        );

        if (hasCourseOrOutcomeChange) {
            const normalizedCourseId = course_id !== undefined
                ? Number(course_id)
                : Number(access.question.course_id);
            const hasCloPayload = clo_id !== undefined || clos !== undefined;
            const cloList = hasCloPayload ? normalizeClosPayload({ clo_id, clos, weight }) : [];
            const fallbackBloom = bloom_level !== undefined
                ? (bloom_level || null)
                : (access.question.bloom_level || null);
            const normalizedBloomLevel = await resolveInheritedBloomLevel(cloList, fallbackBloom, connection);

            await validateQuestionCloIntegrity(teacherId, normalizedCourseId, cloList, connection);

            await connection.query(
                `UPDATE questions
                 SET content = ?, category_id = ?, topic = ?, difficulty = ?, question_type = ?, explanation = ?,
                     course_id = ?, bloom_level = ?, review_status = ?,
                     submitted_for_review_at = CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE submitted_for_review_at END,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [
                    content?.trim(),
                    finalCategoryId,
                    topic?.trim() || null,
                    difficulty || 'medium',
                    question_type || 'single_choice',
                    explanation?.trim() || null,
                    normalizedCourseId,
                    normalizedBloomLevel,
                    nextReviewStatus,
                    shouldResubmitForReview,
                    questionId,
                ]
            );

            const courseChanged = Number(normalizedCourseId) !== Number(access.question.course_id);
            if (hasCloPayload || courseChanged) {
                await connection.query(`DELETE FROM question_clos WHERE question_id = ?`, [questionId]);
                if (cloList.length > 0) {
                    for (const item of cloList) {
                        await connection.query(
                            `INSERT INTO question_clos (question_id, clo_id, weight)
                             VALUES (?, ?, ?)`,
                            [questionId, item.clo_id, item.weight]
                        );
                    }
                }
            }
        } else {
            await connection.query(
                `UPDATE questions
                 SET content = ?, category_id = ?, topic = ?, difficulty = ?, question_type = ?, explanation = ?,
                     review_status = ?,
                     submitted_for_review_at = CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE submitted_for_review_at END,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [
                    content?.trim(),
                    finalCategoryId,
                    topic?.trim() || null,
                    difficulty || 'medium',
                    question_type || 'single_choice',
                    explanation?.trim() || null,
                    nextReviewStatus,
                    shouldResubmitForReview,
                    questionId,
                ]
            );
        }

        if (options && options.length >= 1) {
            await connection.query(`DELETE FROM question_options WHERE question_id = ?`, [questionId]);
            for (let i = 0; i < options.length; i += 1) {
                await connection.query(
                    `INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?)`,
                    [questionId, options[i].option_text, Boolean(options[i].is_correct), i + 1]
                );
            }
        }
        await incrementQuizContentVersions(affectedQuizIds, connection);
        await connection.commit();
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

async function bulkAssignClo(teacherId, { question_ids = [], course_id, clo_id, bloom_level, weight = 100, clos }) {
    if (!question_ids.length) {
        const err = new Error('Danh sách câu hỏi không được để trống.');
        err.statusCode = 400;
        throw err;
    }
    const normalizedCourseId = Number(course_id);
    const cloList = normalizeClosPayload({ clo_id, clos, weight });

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const coursePerms = await getTeacherCoursePermissions(teacherId, normalizedCourseId, connection);
        if (!coursePerms.isAdmin && !coursePerms.canAuthor) {
            const err = new Error('Chỉ giảng viên biên soạn (Author) hoặc Quản trị viên mới có quyền gán/sửa CLO cho câu hỏi.');
            err.statusCode = 403;
            throw err;
        }

        const ownsQuestions = await ensureTeacherQuestions(teacherId, question_ids, connection, normalizedCourseId);
        if (!ownsQuestions) {
            const err = new Error('Một số câu hỏi không tồn tại hoặc không thuộc quyền sở hữu của bạn.');
            err.statusCode = 403;
            throw err;
        }

        await validateQuestionCloIntegrity(teacherId, normalizedCourseId, cloList, connection);

        const resolvedBloom = await resolveInheritedBloomLevel(cloList, bloom_level, connection);
        if (resolvedBloom) {
            await connection.query(
                `UPDATE questions
                 SET course_id = ?,
                     bloom_level = ?,
                     review_status = CASE
                         WHEN ? = 0 AND COALESCE(review_status, 'approved') = 'approved' THEN 'pending_review'
                         ELSE review_status
                     END
                 WHERE id IN (?)`,
                [normalizedCourseId, resolvedBloom, coursePerms.isAdmin ? 1 : 0, question_ids]
            );
        } else {
            await connection.query(
                `UPDATE questions
                 SET course_id = ?,
                     review_status = CASE
                         WHEN ? = 0 AND COALESCE(review_status, 'approved') = 'approved' THEN 'pending_review'
                         ELSE review_status
                     END
                 WHERE id IN (?)`,
                [normalizedCourseId, coursePerms.isAdmin ? 1 : 0, question_ids]
            );
        }

        await connection.query(
            `DELETE FROM question_clos WHERE question_id IN (?)`,
            [question_ids]
        );

        if (cloList.length > 0) {
            for (const qId of question_ids) {
                for (const item of cloList) {
                    await connection.query(
                        `INSERT INTO question_clos (question_id, clo_id, weight)
                         VALUES (?, ?, ?)`,
                        [qId, item.clo_id, item.weight]
                    );
                }
            }
        }

        for (const qId of question_ids) {
            const affectedQuizIds = await getQuestionQuizIds(qId, teacherId, connection, { lock: true });
            await incrementQuizContentVersions(affectedQuizIds, connection);
        }

        await connection.commit();
        return { success: true, count: question_ids.length };
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

async function deleteQuestion(teacherId, questionId) {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const access = await canTeacherEditQuestion(teacherId, questionId, connection);
        if (!access.allowed) {
            const err = new Error(access.message);
            err.statusCode = access.statusCode || 403;
            throw err;
        }

        if (!access.isAdmin) {
            const [pubQuizRows] = await connection.query(
                `SELECT COUNT(*) AS cnt
                 FROM quiz_questions qq
                 JOIN quizzes q ON q.id = qq.quiz_id
                 WHERE qq.question_id = ? AND q.status = 'published'`,
                [questionId]
            );
            if (Number(pubQuizRows[0]?.cnt || 0) > 0) {
                const err = new Error('Không thể xóa câu hỏi đang nằm trong đề thi đã phát hành. Vui lòng gỡ câu hỏi khỏi đề thi hoặc chuyển đề về bản nháp trước.');
                err.statusCode = 409;
                err.code = 'QUESTION_IN_PUBLISHED_QUIZ';
                throw err;
            }
        }

        const affectedQuizIds = await getQuestionQuizIds(
            questionId,
            teacherId,
            connection,
            { lock: true }
        );
        await connection.query(`UPDATE questions SET status = 'inactive' WHERE id = ?`, [questionId]);
        await incrementQuizContentVersions(affectedQuizIds, connection);
        await connection.commit();
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

async function bulkDeleteQuestions(teacherId, questionIds = []) {
    const uniqueIds = [...new Set(
        (Array.isArray(questionIds) ? questionIds : [])
            .map((rawId) => Number(rawId))
            .filter((n) => Number.isInteger(n) && n > 0)
    )];

    if (uniqueIds.length === 0) {
        const err = new Error('Vui lòng chọn ít nhất 1 câu hỏi để xóa.');
        err.statusCode = 400;
        throw err;
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const deletableIds = [];
        const skipped = [];
        const affectedQuizIdSet = new Set();

        for (const qId of uniqueIds) {
            const access = await canTeacherEditQuestion(teacherId, qId, connection);
            if (!access.allowed) {
                skipped.push({
                    id: qId,
                    statusCode: access.statusCode || 403,
                    reason: access.message || 'Không có quyền xóa câu hỏi này.',
                });
                continue;
            }

            if (!access.isAdmin) {
                const [pubQuizRows] = await connection.query(
                    `SELECT COUNT(*) AS cnt
                     FROM quiz_questions qq
                     JOIN quizzes q ON q.id = qq.quiz_id
                     WHERE qq.question_id = ? AND q.status = 'published'`,
                    [qId]
                );
                if (Number(pubQuizRows[0]?.cnt || 0) > 0) {
                    skipped.push({
                        id: qId,
                        statusCode: 409,
                        code: 'QUESTION_IN_PUBLISHED_QUIZ',
                        reason: 'Câu hỏi đang nằm trong đề thi đã phát hành.',
                    });
                    continue;
                }
            }

            const qQuizIds = await getQuestionQuizIds(qId, teacherId, connection, { lock: true });
            qQuizIds.forEach((quizId) => affectedQuizIdSet.add(quizId));
            deletableIds.push(qId);
        }

        if (deletableIds.length === 0) {
            const firstSkipped = skipped[0];
            const err = new Error(
                firstSkipped?.code === 'QUESTION_IN_PUBLISHED_QUIZ'
                    ? 'Không thể xóa vì tất cả câu hỏi đã chọn đều đang nằm trong đề thi đã phát hành.'
                    : (firstSkipped?.reason || 'Không thể xóa các câu hỏi đã chọn.')
            );
            err.statusCode = firstSkipped?.statusCode || 403;
            if (firstSkipped?.code) err.code = firstSkipped.code;
            throw err;
        }

        const placeholders = deletableIds.map(() => '?').join(', ');
        await connection.query(
            `UPDATE questions SET status = 'inactive' WHERE id IN (${placeholders})`,
            deletableIds
        );
        await incrementQuizContentVersions([...affectedQuizIdSet], connection);
        await connection.commit();

        return {
            deletedCount: deletableIds.length,
            deletedIds: deletableIds,
            skippedCount: skipped.length,
            skipped,
        };
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

async function reviewQuestion(reviewerId, questionId, { action, comment = '', review_comment = '' }) {
    const cleanComment = String(comment || review_comment || '').trim();
    if (['request_revision', 'reject'].includes(action) && cleanComment.length < 3) {
        const err = new Error(
            action === 'request_revision'
                ? 'Vui lòng nhập nội dung gợi ý chỉnh sửa (tối thiểu 3 ký tự) để người tạo ngân hàng cập nhật.'
                : 'Vui lòng nhập lý do từ chối câu hỏi (tối thiểu 3 ký tự).'
        );
        err.statusCode = 400;
        throw err;
    }

    const [rows] = await db.query(
        `SELECT q.id, q.content, q.course_id, q.created_by, q.review_status,
                c.code AS course_code, c.name AS course_name
         FROM questions q
         LEFT JOIN courses c ON c.id = q.course_id
         WHERE q.id = ? AND q.status != 'inactive'
         LIMIT 1`,
        [questionId]
    );
    if (!rows.length) {
        const err = new Error('Không tìm thấy câu hỏi cần phản biện.');
        err.statusCode = 404;
        throw err;
    }
    const q = rows[0];
    const perms = await getTeacherCoursePermissions(reviewerId, q.course_id);
    if (!perms.canReview) {
        const err = new Error('Bạn chưa được phân công nhiệm vụ phản biện ngân hàng câu hỏi cho học phần này.');
        err.statusCode = 403;
        throw err;
    }
    if (!perms.isAdmin && Number(q.created_by) === Number(reviewerId)) {
        const err = new Error('Người biên soạn không được tự phản biện câu hỏi do chính mình tạo.');
        err.statusCode = 403;
        throw err;
    }

    const nextStatusMap = {
        approve: 'approved',
        request_revision: 'needs_revision',
        reject: 'rejected',
    };
    const nextReviewStatus = nextStatusMap[action];
    if (!nextReviewStatus) {
        const err = new Error('Hành động phản biện không hợp lệ.');
        err.statusCode = 400;
        throw err;
    }

    await db.query(
        `UPDATE questions
         SET review_status = ?,
             reviewed_by = ?,
             review_comment = ?,
             reviewed_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [nextReviewStatus, reviewerId, cleanComment || null, questionId]
    );

    if (q.created_by && Number(q.created_by) !== Number(reviewerId)) {
        const actionLabels = {
            approved: 'đã được DUYỆT vào ngân hàng đề thi chính thức',
            needs_revision: `cần chỉnh sửa theo góp ý phản biện: "${cleanComment}"`,
            rejected: `đã bị TỪ CHỐI: "${cleanComment}"`,
        };
        const preview = String(q.content || '').replace(/\s+/g, ' ').slice(0, 80);
        await safeCreateNotifications([{
            userId: q.created_by,
            title: `Kết quả phản biện câu hỏi [${q.course_code || 'Học phần'}]`,
            message: `Câu hỏi "${preview}..." ${actionLabels[nextReviewStatus]}.`,
            type: nextReviewStatus === 'approved' ? 'success' : (nextReviewStatus === 'needs_revision' ? 'warning' : 'error'),
            link: '/teacher/dashboard?tab=questions',
        }]);
    }

    return {
        questionId: Number(questionId),
        review_status: nextReviewStatus,
        review_comment: cleanComment || null,
        reviewed_by: reviewerId,
    };
}

async function bulkReviewQuestions(reviewerId, { question_ids = [], action, comment = '', review_comment = '' }) {
    if (!Array.isArray(question_ids) || !question_ids.length) {
        const err = new Error('Danh sách câu hỏi phản biện không được để trống.');
        err.statusCode = 400;
        throw err;
    }
    const cleanComment = String(comment || review_comment || '').trim();
    const results = [];
    for (const qId of question_ids) {
        const res = await reviewQuestion(reviewerId, qId, { action, comment: cleanComment });
        results.push(res);
    }
    return {
        reviewedCount: results.length,
        results,
    };
}

async function getCourseCloBanksSummary(userId, courseId) {
    const perms = await getTeacherCoursePermissions(userId, courseId);
    if (!perms.canView) {
        const err = new Error('Bạn không có quyền truy cập học phần này.');
        err.statusCode = 403;
        throw err;
    }

    const [courseRows] = await db.query(
        `SELECT id, code, name, name_en, credits, student_threshold, class_target, status
         FROM courses WHERE id = ? LIMIT 1`,
        [courseId]
    );
    if (!courseRows.length) {
        const err = new Error('Không tìm thấy học phần.');
        err.statusCode = 404;
        throw err;
    }

    const [clos] = await db.query(
        `SELECT cc.id, cc.course_id, cc.code, cc.description, cc.domain, cc.bloom_level, cc.level_text,
                cc.is_core, cc.threshold, cc.target, cc.quota_easy, cc.quota_medium, cc.quota_hard,
                cc.rubric_levels, cc.sort_order, cc.is_active,
                COUNT(q.id) AS total_questions,
                COUNT(CASE WHEN q.id IS NOT NULL AND COALESCE(q.review_status, 'approved') = 'approved' THEN 1 END) AS approved_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND q.review_status = 'pending_review' THEN 1 END) AS pending_review_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND q.review_status = 'needs_revision' THEN 1 END) AS needs_revision_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND q.review_status = 'rejected' THEN 1 END) AS rejected_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND q.difficulty = 'easy' THEN 1 END) AS easy_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND q.difficulty = 'medium' THEN 1 END) AS medium_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND q.difficulty = 'hard' THEN 1 END) AS hard_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND COALESCE(q.review_status, 'approved') = 'approved' AND q.difficulty = 'easy' THEN 1 END) AS approved_easy_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND COALESCE(q.review_status, 'approved') = 'approved' AND q.difficulty = 'medium' THEN 1 END) AS approved_medium_count,
                COUNT(CASE WHEN q.id IS NOT NULL AND COALESCE(q.review_status, 'approved') = 'approved' AND q.difficulty = 'hard' THEN 1 END) AS approved_hard_count
         FROM course_clos cc
         LEFT JOIN question_clos qc ON qc.clo_id = cc.id
         LEFT JOIN questions q ON q.id = qc.question_id AND q.status != 'inactive' AND q.course_id = cc.course_id
         WHERE cc.course_id = ? AND cc.is_active = TRUE
         GROUP BY cc.id
         ORDER BY cc.sort_order ASC, cc.code ASC`,
        [courseId]
    );

    const [unassignedRows] = await db.query(
        `SELECT COUNT(*) AS count
         FROM questions q
         WHERE q.course_id = ? AND q.status != 'inactive'
           AND NOT EXISTS (SELECT 1 FROM question_clos qc WHERE qc.question_id = q.id)`,
        [courseId]
    );

    return {
        course: courseRows[0],
        permissions: perms,
        unassignedCount: Number(unassignedRows[0]?.count || 0),
        cloBanks: clos.map((row) => {
            const quotaEasy = Math.max(0, Number(row.quota_easy || 0));
            const quotaMedium = Math.max(0, Number(row.quota_medium || 0));
            const quotaHard = Math.max(0, Number(row.quota_hard || 0));
            return {
                id: row.id,
                course_id: row.course_id,
                code: row.code,
                description: row.description,
                domain: row.domain,
                bloom_level: row.bloom_level,
                level_text: row.level_text,
                is_core: Boolean(row.is_core),
                threshold: row.threshold !== null ? Number(row.threshold) : Number(courseRows[0].student_threshold || 50),
                target: row.target !== null ? Number(row.target) : Number(courseRows[0].class_target || 70),
                quota_easy: quotaEasy,
                quota_medium: quotaMedium,
                quota_hard: quotaHard,
                quota_total: quotaEasy + quotaMedium + quotaHard,
                rubric_levels: normalizeRubricLevels(row.rubric_levels, row),
                sort_order: Number(row.sort_order || 0),
                total_questions: Number(row.total_questions || 0),
                approved_count: Number(row.approved_count || 0),
                pending_review_count: Number(row.pending_review_count || 0),
                needs_revision_count: Number(row.needs_revision_count || 0),
                rejected_count: Number(row.rejected_count || 0),
                difficulty_breakdown: {
                    easy: Number(row.easy_count || 0),
                    medium: Number(row.medium_count || 0),
                    hard: Number(row.hard_count || 0),
                },
                approved_difficulty_breakdown: {
                    easy: Number(row.approved_easy_count || 0),
                    medium: Number(row.approved_medium_count || 0),
                    hard: Number(row.approved_hard_count || 0),
                },
            };
        }),
    };
}

module.exports = {
    ensureTeacherQuestions,
    validateApprovedQuizQuestions,
    listQuestions,
    getQuestionWithOptions,
    createQuestion,
    bulkCreateQuestions,
    bulkAssignClo,
    validateQuestionCloIntegrity,
    normalizeClosPayload,
    findOwnQuestion,
    canTeacherEditQuestion,
    updateQuestion,
    deleteQuestion,
    bulkDeleteQuestions,
    getTeacherCourseRole,
    getTeacherCoursePermissions,
    reviewQuestion,
    bulkReviewQuestions,
    getCourseCloBanksSummary,
    logQuestionAccess,
};
