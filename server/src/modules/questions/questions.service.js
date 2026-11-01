const db = require('../../infrastructure/database/pool');
const aiQuestionService = require('../../infrastructure/ai/aiQuestionService');
const { validateGeneratedQuestions } = require('../../infrastructure/ai/aiQuestionValidator');
const {
    getQuestionQuizIds,
    incrementQuizContentVersions,
} = require('../quizzes/versioning.service');

/**
 * Questions module service — Phase 4: Course-level Question Bank & Roles.
 */
const { safeCreateNotifications } = require('../notifications/notifications.service');

function compactText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

async function getTeacherCourseRole(teacherId, courseId, connection = db) {
    if (!courseId) return null;
    const [rows] = await connection.query(
        `SELECT c.id, c.created_by,
                u.role AS user_system_role,
                (SELECT cta.role FROM course_teacher_assignments cta
                 WHERE cta.course_id = c.id AND cta.teacher_id = ?
                 ORDER BY CASE
                     WHEN cta.role IN ('course_lead', 'primary_instructor') THEN 0
                     ELSE 1
                 END ASC
                 LIMIT 1) AS assignment_role
         FROM courses c
         LEFT JOIN users u ON u.id = ?
         WHERE c.id = ?
         LIMIT 1`,
        [teacherId, teacherId, courseId]
    );
    if (!rows.length) return null;
    const row = rows[0];
    if (row.user_system_role === 'admin') {
        return 'course_lead';
    }
    if (['course_lead', 'primary_instructor'].includes(row.assignment_role)) {
        return 'course_lead';
    }
    if (['instructor', 'lecturer', 'teaching_assistant'].includes(row.assignment_role)) {
        return 'instructor';
    }
    if (Number(row.created_by) === Number(teacherId)) {
        const [leadAssignments] = await connection.query(
            `SELECT 1 FROM course_teacher_assignments
             WHERE course_id = ? AND role IN ('course_lead', 'primary_instructor')
             LIMIT 1`,
            [courseId]
        );
        if (!leadAssignments.length) {
            return 'course_lead';
        }
    }
    return null;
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
           AND q.status = 'active'
           AND (
               q.created_by = ?
               OR (? IS NOT NULL AND EXISTS (
                   SELECT 1 FROM course_teacher_assignments cta_target
                   WHERE cta_target.course_id = ? AND cta_target.teacher_id = ?
                     AND cta_target.role IN ('course_lead', 'primary_instructor')
               ))
               OR EXISTS (
                   SELECT 1 FROM course_teacher_assignments cta
                   WHERE cta.course_id = q.course_id AND cta.teacher_id = ?
               )
               OR EXISTS (
                   SELECT 1 FROM courses c
                   WHERE (c.id = q.course_id OR c.id = ?) AND (
                       c.created_by = ?
                       OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
                   )
               )
           )`,
        [questionIds, teacherId, targetCourseId, targetCourseId, teacherId, teacherId, targetCourseId, teacherId, teacherId]
    );

    return Number(rows[0]?.total || 0) === questionIds.length;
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

async function listQuestions(
    teacherId,
    { search = '', category = 'all', difficulty = 'all', status = 'active', course_id = 'all', clo_id = 'all', bloom_level = 'all' },
    { limit, offset },
    reqContext = {}
) {
    const conds = ["q.status != 'inactive'"];
    const vals = [];

    let isCourseLevel = false;
    let courseRole = null;

    if (course_id && course_id !== 'all' && course_id !== 'unassigned') {
        const courseIdNum = Number(course_id);
        courseRole = await getTeacherCourseRole(teacherId, courseIdNum);
        if (!courseRole) {
            const err = new Error('Bạn không được phân công giảng dạy học phần này.');
            err.statusCode = 403;
            throw err;
        }

        isCourseLevel = true;
        conds.push('q.course_id = ?');
        vals.push(courseIdNum);

        if (courseRole === 'instructor') {
            await logQuestionAccess(teacherId, courseIdNum, 'view_course_bank', reqContext.ip, reqContext.userAgent);
            if (status === 'draft') {
                conds.push('q.status = ? AND q.created_by = ?');
                vals.push('draft', teacherId);
            } else if (status === 'active') {
                conds.push('q.status = ?');
                vals.push('active');
            } else if (status === 'all') {
                conds.push('(q.status = ? OR (q.status = ? AND q.created_by = ?))');
                vals.push('active', 'draft', teacherId);
            } else {
                conds.push('q.status = ?');
                vals.push(status);
            }
        } else {
            // course_lead sees active and draft questions of the course
            if (status && status !== 'all') {
                conds.push('q.status = ?');
                vals.push(status);
            }
        }
    } else if (course_id === 'unassigned') {
        conds.push('q.created_by = ? AND q.course_id IS NULL');
        vals.push(teacherId);
        if (status && status !== 'all') {
            conds.push('q.status = ?');
            vals.push(status);
        }
    } else {
        // course_id === 'all'
        conds.push(`(
            q.created_by = ?
            OR (q.status = 'active' AND q.course_id IN (
                SELECT cta.course_id FROM course_teacher_assignments cta WHERE cta.teacher_id = ?
            ))
            OR (q.course_id IN (SELECT c.id FROM courses c WHERE c.created_by = ?))
            OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
        )`);
        vals.push(teacherId, teacherId, teacherId, teacherId);

        if (status && status !== 'all') {
            conds.push('q.status = ?');
            vals.push(status);
        }
    }

    if (search.trim()) { const kw = `%${search.trim()}%`; conds.push('q.content LIKE ?'); vals.push(kw); }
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
                         q.status, q.created_at, q.course_id, q.bloom_level, q.created_by,
                         cr.code AS "courseCode", cr.name AS "courseName",
                         u.name AS "creatorName",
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
                  WHERE ${where}
                  ORDER BY q.created_at DESC
                  LIMIT ? OFFSET ?`, [...vals, limit, offset]),
    ]);

    const total = Number(countRows[0]?.total || 0);
    const statsRow = statsRows[0] || {};

    if (rows.length > 0) {
        const questionIds = rows.map((r) => r.id);
        const [cloRows] = await db.query(
            `SELECT qc.question_id, qc.clo_id, qc.weight, cc.code, cc.description, cc.bloom_level
             FROM question_clos qc
             JOIN course_clos cc ON cc.id = qc.clo_id
             WHERE qc.question_id IN (?)
             ORDER BY cc.sort_order ASC, cc.id ASC`,
            [questionIds]
        );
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
        rows.forEach((r) => {
            r.clos = cloMap.get(r.id) || [];
            r.clo = r.clos[0] || null;
            r.is_own = Number(r.created_by) === Number(teacherId);
            r.can_edit = courseRole === 'course_lead' || (Number(r.created_by) === Number(teacherId) && (r.status === 'draft' || !courseRole));
        });
    }

    return {
        rows,
        total,
        stats: {
            categoryCount: Number(statsRow.categoryCount || 0),
            courseCount: Number(statsRow.categoryCount || 0),
            needsCompletion: Number(statsRow.needsCompletion || 0),
            draftCount: Number(statsRow.draftCount || 0),
            myDraftCount: Number(statsRow.myDraftCount || 0),
            courseRole: courseRole || (isCourseLevel ? 'instructor' : null),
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
    let isInstructor = false;
    if (Number(q.created_by) === Number(teacherId)) {
        authorized = true;
    } else if (q.course_id) {
        const role = await getTeacherCourseRole(teacherId, q.course_id);
        if (role === 'course_lead') {
            authorized = true;
        } else if (role === 'instructor') {
            if (q.status === 'active' || (q.status === 'draft' && Number(q.created_by) === Number(teacherId))) {
                authorized = true;
                isInstructor = true;
            }
        }
    } else {
        const [uRows] = await db.query(`SELECT role FROM users WHERE id = ?`, [teacherId]);
        if (uRows[0]?.role === 'admin') authorized = true;
    }

    if (!authorized) return null;

    if (isInstructor && q.course_id) {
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

        const normalizedBloomLevel = bloom_level || null;
        const cloList = normalizeClosPayload({ clo_id, clos, weight });

        const role = await getTeacherCourseRole(teacherId, normalizedCourseId, connection);
        if (!role) {
            const err = new Error('Bạn không được phân công giảng dạy học phần này.');
            err.statusCode = 403;
            throw err;
        }
        const initialStatus = role === 'instructor' ? 'draft' : 'active';

        await validateQuestionCloIntegrity(teacherId, normalizedCourseId, cloList, connection);

        let finalCategoryId = category_id ? Number(category_id) : null;
        if (!finalCategoryId) {
            const [defaultCats] = await connection.query('SELECT id FROM quiz_categories WHERE is_active = TRUE ORDER BY id ASC LIMIT 1');
            if (defaultCats.length > 0) finalCategoryId = defaultCats[0].id;
        }

        const [result] = await connection.query(
            `INSERT INTO questions
                (content, category_id, topic, difficulty, question_type, explanation, created_by, course_id, bloom_level, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        const roleCache = new Map();

        const resolveCourseRole = async (cId) => {
            if (!cId) return null;
            if (roleCache.has(cId)) return roleCache.get(cId);
            const r = await getTeacherCourseRole(teacherId, cId, connection);
            roleCache.set(cId, r);
            return r;
        };

        if (normalizedCourseId) {
            const role = await resolveCourseRole(normalizedCourseId);
            if (!role) {
                const err = new Error('Không tìm thấy học phần hoặc bạn không được phân công giảng dạy học phần này.');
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

            const qRole = await resolveCourseRole(qCourseId);
            if (!qRole) {
                const err = new Error('Không tìm thấy học phần hoặc bạn không được phân công giảng dạy học phần này.');
                err.statusCode = 403;
                throw err;
            }
            const initialStatus = qRole === 'instructor' ? 'draft' : 'active';
            const bloomLevel = question.bloomLevel || question.bloom_level || null;

            const [result] = await connection.query(
                `INSERT INTO questions (content, category_id, topic, difficulty, question_type, explanation, created_by, course_id, bloom_level, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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

            const cloId = Number(question.cloId ?? question.clo_id);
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
        `SELECT q.id, q.created_by, q.course_id, q.status, q.category_id, q.bloom_level
         FROM questions q
         WHERE q.id = ?`,
        [questionId]
    );
    if (!rows.length) return { allowed: false, statusCode: 404, message: 'Không tìm thấy câu hỏi.' };
    const q = rows[0];

    const [uRows] = await connection.query(`SELECT role FROM users WHERE id = ?`, [teacherId]);
    if (uRows[0]?.role === 'admin') return { allowed: true, question: q };

    if (q.course_id) {
        const role = await getTeacherCourseRole(teacherId, q.course_id, connection);
        if (role === 'course_lead') {
            return { allowed: true, question: q };
        }
        if (role === 'instructor') {
            if (Number(q.created_by) === Number(teacherId) && q.status === 'draft') {
                return { allowed: true, question: q };
            }
            return {
                allowed: false,
                statusCode: 403,
                message: 'Chỉ Giảng viên Chủ nhiệm học phần mới có quyền chỉnh sửa hoặc xóa câu hỏi chính thức của học phần.',
            };
        }
        return { allowed: false, statusCode: 403, message: 'Bạn không được phân công giảng dạy học phần này.' };
    }

    if (Number(q.created_by) === Number(teacherId)) return { allowed: true, question: q };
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
            const normalizedBloomLevel = bloom_level !== undefined
                ? (bloom_level || null)
                : (access.question.bloom_level || null);
            const hasCloPayload = clo_id !== undefined || clos !== undefined;
            const cloList = hasCloPayload ? normalizeClosPayload({ clo_id, clos, weight }) : [];

            await validateQuestionCloIntegrity(teacherId, normalizedCourseId, cloList, connection);

            await connection.query(
                `UPDATE questions
                 SET content = ?, category_id = ?, topic = ?, difficulty = ?, question_type = ?, explanation = ?,
                     course_id = ?, bloom_level = ?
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
                 SET content = ?, category_id = ?, topic = ?, difficulty = ?, question_type = ?, explanation = ?
                 WHERE id = ?`,
                [
                    content?.trim(),
                    finalCategoryId,
                    topic?.trim() || null,
                    difficulty || 'medium',
                    question_type || 'single_choice',
                    explanation?.trim() || null,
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

        const ownsQuestions = await ensureTeacherQuestions(teacherId, question_ids, connection, normalizedCourseId);
        if (!ownsQuestions) {
            const err = new Error('Một số câu hỏi không tồn tại hoặc không thuộc quyền sở hữu của bạn.');
            err.statusCode = 403;
            throw err;
        }

        await validateQuestionCloIntegrity(teacherId, normalizedCourseId, cloList, connection);

        if (bloom_level) {
            await connection.query(
                `UPDATE questions
                 SET course_id = ?, bloom_level = ?
                 WHERE id IN (?)`,
                [normalizedCourseId, bloom_level, question_ids]
            );
        } else {
            await connection.query(
                `UPDATE questions
                 SET course_id = ?
                 WHERE id IN (?)`,
                [normalizedCourseId, question_ids]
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

async function approveQuestion(teacherId, questionId) {
    const [rows] = await db.query(
        `SELECT q.*, co.name AS course_name
         FROM questions q
         LEFT JOIN courses co ON co.id = q.course_id
         WHERE q.id = ?`,
        [questionId]
    );
    if (!rows.length) {
        const error = new Error('Không tìm thấy câu hỏi.');
        error.statusCode = 404;
        throw error;
    }
    const question = rows[0];
    if (!question.course_id) {
        const error = new Error('Câu hỏi này không thuộc học phần nào.');
        error.statusCode = 400;
        throw error;
    }

    const role = await getTeacherCourseRole(teacherId, question.course_id);
    if (role !== 'course_lead') {
        const error = new Error('Chỉ Giảng viên Chủ nhiệm học phần mới có quyền duyệt câu hỏi.');
        error.statusCode = 403;
        throw error;
    }

    await db.query(`UPDATE questions SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [questionId]);

    if (question.created_by && Number(question.created_by) !== Number(teacherId)) {
        await safeCreateNotifications([question.created_by], {
            title: 'Câu hỏi đề xuất đã được duyệt',
            message: `Câu hỏi của bạn trong môn "${question.course_name || 'Học phần'}" đã được duyệt vào ngân hàng câu hỏi chính thức.`,
            type: 'system',
            link: '/teacher/dashboard?tab=questions',
        });
    }

    return { success: true, message: 'Đã duyệt câu hỏi vào ngân hàng chính thức.' };
}

async function rejectQuestion(teacherId, questionId, reason = '') {
    const [rows] = await db.query(
        `SELECT q.*, co.name AS course_name
         FROM questions q
         LEFT JOIN courses co ON co.id = q.course_id
         WHERE q.id = ?`,
        [questionId]
    );
    if (!rows.length) {
        const error = new Error('Không tìm thấy câu hỏi.');
        error.statusCode = 404;
        throw error;
    }
    const question = rows[0];
    if (!question.course_id) {
        const error = new Error('Câu hỏi này không thuộc học phần nào.');
        error.statusCode = 400;
        throw error;
    }

    const role = await getTeacherCourseRole(teacherId, question.course_id);
    if (role !== 'course_lead') {
        const error = new Error('Chỉ Giảng viên Chủ nhiệm học phần mới có quyền từ chối câu hỏi.');
        error.statusCode = 403;
        throw error;
    }

    await db.query(`UPDATE questions SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [questionId]);

    if (question.created_by && Number(question.created_by) !== Number(teacherId)) {
        await safeCreateNotifications([question.created_by], {
            title: 'Câu hỏi đề xuất chưa được duyệt',
            message: `Câu hỏi đề xuất của bạn trong môn "${question.course_name || 'Học phần'}" đã bị từ chối${reason ? `: ${reason}` : '.'}`,
            type: 'system',
            link: '/teacher/dashboard?tab=questions',
        });
    }

    return { success: true, message: 'Đã từ chối câu hỏi đề xuất.' };
}

module.exports = {
    ensureTeacherQuestions,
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
    approveQuestion,
    rejectQuestion,
    getTeacherCourseRole,
    logQuestionAccess,
};
