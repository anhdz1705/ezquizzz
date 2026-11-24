const db = require('../../infrastructure/database/pool');
const { incrementQuizContentVersions } = require('./versioning.service');
const {
    safeNotifyStudents,
    safeNotifyClassStudents,
    safeCreateNotifications,
} = require('../notifications/notifications.service');
const { normalizeViolationAction } = require('../../shared/antiCheatUtils');

const RESULT_VISIBILITY_VALUES = new Set(['immediately', 'after_close', 'never']);

function normalizeResultVisibility(value, showExplanation = true) {
    if (value === 'manual') return 'never';
    if (RESULT_VISIBILITY_VALUES.has(value)) return value;
    return showExplanation ? 'immediately' : 'never';
}

function normalizeOptionalDate(value, fieldName) {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        const error = new Error(`${fieldName} không hợp lệ.`);
        error.statusCode = 400;
        throw error;
    }
    return date;
}

function validateSchedule(openAt, closeAt) {
    if (openAt && closeAt && openAt.getTime() >= closeAt.getTime()) {
        const error = new Error('Thời gian đóng bài phải sau thời gian mở bài.');
        error.statusCode = 400;
        throw error;
    }
}

function normalizeJoinMaxUses(value) {
    const numericValue = Number(value || 0);
    if (!Number.isInteger(numericValue) || numericValue < 0 || numericValue > 100000) {
        const error = new Error('Giới hạn lượt dùng mã phải từ 0 đến 100000.');
        error.statusCode = 400;
        throw error;
    }
    return numericValue;
}

async function ensureTeacherOwnsQuiz(teacherId, quizId, connection = db) {
    const [rows] = await connection.query(
        `SELECT q.id, q.title, q.status, q.join_code, q.join_enabled,
                q.join_expires_at, q.join_max_uses, q.access_type, q.quiz_type,
                q.content_version,
                q.course_id, q.assessment_component_id, q.scope, q.class_id,
                (SELECT COUNT(*) FROM quiz_attempts qa
                 WHERE qa.quiz_id = q.id) AS attempt_count,
                (SELECT COUNT(*) FROM quiz_attempts qa
                 WHERE qa.quiz_id = q.id
                   AND qa.status = 'in_progress') AS in_progress_attempts,
                (SELECT COUNT(*) FROM quiz_participants qp
                 WHERE qp.quiz_id = q.id
                   AND qp.joined_by IN ('code', 'link')) AS join_use_count
         FROM quizzes q
         WHERE q.id = ? AND (
             q.created_by = ?
             OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
             OR (q.scope = 'common' AND (
                 EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ?)
                 OR EXISTS (SELECT 1 FROM courses c WHERE c.id = q.course_id AND c.created_by = ?)
             ))
             OR (q.class_id IN (SELECT cc.id FROM course_classes cc WHERE cc.teacher_id = ?))
         )
         LIMIT 1`,
        [quizId, teacherId, teacherId, teacherId, teacherId, teacherId]
    );

    return rows[0] || null;
}

async function syncExpiredQuizzes(connection = db) {
    try {
        await connection.query(`
            UPDATE quizzes q
            SET status = 'archived', updated_at = CURRENT_TIMESTAMP
            WHERE q.status = 'published'
              AND (
                  (q.close_time IS NOT NULL AND q.close_time <= CURRENT_TIMESTAMP)
                  OR EXISTS (
                      SELECT 1
                      FROM quiz_settings qs
                      WHERE qs.quiz_id = q.id
                        AND qs.close_at IS NOT NULL
                        AND qs.close_at <= CURRENT_TIMESTAMP
                  )
              )
        `);
    } catch (err) {
        console.warn('syncExpiredQuizzes warning:', err.message);
    }
}

async function listQuizzes(teacherId, {
    limit,
    offset,
    scope = 'all',
    course_id = 'all',
    class_id = 'all',
    status = 'all',
    search = '',
}) {
    await syncExpiredQuizzes();

    const conds = [`(
        q.created_by = ?
        OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
        OR (q.scope = 'common' AND (
            EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ?)
            OR EXISTS (SELECT 1 FROM courses c WHERE c.id = q.course_id AND c.created_by = ?)
        ))
        OR (q.class_id IN (SELECT cc.id FROM course_classes cc WHERE cc.teacher_id = ?))
    )`];
    const vals = [teacherId, teacherId, teacherId, teacherId, teacherId];

    if (scope && scope !== 'all') {
        conds.push('q.scope = ?');
        vals.push(scope);
    }
    if (course_id && course_id !== 'all') {
        conds.push('q.course_id = ?');
        vals.push(Number(course_id));
    }
    if (class_id && class_id !== 'all') {
        conds.push('q.class_id = ?');
        vals.push(Number(class_id));
    }
    if (status && status !== 'all') {
        if (status === 'published') {
            conds.push(`(q.status = 'published' AND (COALESCE(q.close_time, qs.close_at) IS NULL OR COALESCE(q.close_time, qs.close_at) > CURRENT_TIMESTAMP))`);
        } else if (status === 'archived') {
            conds.push(`(q.status = 'archived' OR (q.status = 'published' AND COALESCE(q.close_time, qs.close_at) IS NOT NULL AND COALESCE(q.close_time, qs.close_at) <= CURRENT_TIMESTAMP))`);
        } else {
            conds.push('q.status = ?');
            vals.push(status);
        }
    }
    if (search && String(search).trim()) {
        conds.push('LOWER(q.title) LIKE ?');
        vals.push(`%${String(search).trim().toLowerCase()}%`);
    }

    const where = conds.join(' AND ');

    const [[countRow], [rows]] = await Promise.all([
        db.query(
            `SELECT COUNT(*) AS total
             FROM quizzes q
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             WHERE ${where}`,
            vals
        ),
        db.query(`
            SELECT q.id, q.title, q.category_id, COALESCE(c.name, co.name, 'Học phần') AS "categoryName", q.difficulty,
                   q.question_count, q.duration, q.passing_score, q.status, q.created_at,
                   q.join_code, q.join_enabled, q.join_expires_at, q.access_type, q.quiz_type,
                   q.content_version, q.scope, q.parent_quiz_id,
                   q.course_id, q.assessment_component_id,
                   q.class_id, q.semester_id, q.exam_type, q.open_time, q.close_time, q.is_strict_roster,
                   co.code AS "courseCode", co.name AS "courseName",
                   ac.name AS "assessmentComponentName",
                   cc.class_code AS "classCode", cc.class_name AS "className",
                   sem.code AS "semesterCode", sem.name AS "semesterName",
                   qs.open_at, qs.close_at,
                   (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts,
                   (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id) AS "attemptCount",
                   (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='in_progress') AS "inProgressAttempts",
                   (SELECT COUNT(*) FROM quizzes sub WHERE sub.parent_quiz_id = q.id) AS scheduled_classes_count,
                   (SELECT cta.role FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ? LIMIT 1) AS teacher_course_role,
                   CASE WHEN q.created_by = ? OR cc.teacher_id = ? THEN 1 ELSE 0 END AS is_creator
            FROM quizzes q
            LEFT JOIN quiz_categories c ON c.id = q.category_id
            LEFT JOIN courses co ON co.id = q.course_id
            LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
            LEFT JOIN course_classes cc ON cc.id = q.class_id
            LEFT JOIN academic_semesters sem ON sem.id = q.semester_id
            LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
            WHERE ${where}
            ORDER BY q.created_at DESC
            LIMIT ? OFFSET ?
        `, [teacherId, teacherId, teacherId, ...vals, limit, offset]),
    ]);
    const total = Number(countRow[0]?.total || 0);
    return { rows, total };
}

async function getQuizDetail(teacherId, quizId) {
    await syncExpiredQuizzes();
    const [qRows] = await db.query(
        `SELECT q.*, COALESCE(c.name, co.name, 'Học phần') AS "categoryName",
                co.code AS "courseCode", co.name AS "courseName",
                ac.name AS "assessmentComponentName", ac.group_type AS "assessmentComponentGroup",
                cc.class_code AS "classCode", cc.class_name AS "className",
                sem.code AS "semesterCode", sem.name AS "semesterName",
                qs.open_at, qs.close_at,
                (SELECT COUNT(*)
                 FROM quiz_attempts qa
                 WHERE qa.quiz_id = q.id
                   AND qa.status = 'in_progress') AS "inProgressAttempts"
         FROM quizzes q
         LEFT JOIN quiz_categories c ON c.id = q.category_id
         LEFT JOIN courses co ON co.id = q.course_id
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         LEFT JOIN course_classes cc ON cc.id = q.class_id
         LEFT JOIN academic_semesters sem ON sem.id = q.semester_id
         LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
         WHERE q.id = ? AND (
             q.created_by = ?
             OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
             OR (q.scope = 'common' AND (
                 EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ?)
                 OR EXISTS (SELECT 1 FROM courses c WHERE c.id = q.course_id AND c.created_by = ?)
             ))
             OR (q.class_id IN (SELECT cc2.id FROM course_classes cc2 WHERE cc2.teacher_id = ?))
         )`,
        [quizId, teacherId, teacherId, teacherId, teacherId, teacherId]
    );
    if (!qRows.length) return null;

    const [settings] = await db.query(`SELECT * FROM quiz_settings WHERE quiz_id = ?`, [quizId]);
    const [questions] = await db.query(`
        SELECT q.id, q.content, q.difficulty, q.question_type, q.bloom_level, qq.order_number, qq.score
        FROM quiz_questions qq
        JOIN questions q ON q.id = qq.question_id
        WHERE qq.quiz_id = ?
        ORDER BY qq.order_number ASC
    `, [quizId]);

    const questionIds = questions.map((q) => q.id);
    const [cloRows] = questionIds.length ? await db.query(`
        SELECT qc.question_id, qc.clo_id, qc.weight, c.code, c.description, c.bloom_level
        FROM question_clos qc
        JOIN course_clos c ON c.id = qc.clo_id
        WHERE qc.question_id IN (?)
    `, [questionIds]) : [[]];

    const closByQuestion = new Map();
    for (const row of cloRows) {
        const qId = Number(row.question_id);
        if (!closByQuestion.has(qId)) closByQuestion.set(qId, []);
        closByQuestion.get(qId).push({
            id: Number(row.clo_id),
            code: row.code,
            description: row.description,
            weight: Number(row.weight),
            bloomLevel: row.bloom_level,
        });
    }

    const enhancedQuestions = questions.map((q) => ({
        ...q,
        clos: closByQuestion.get(Number(q.id)) || [],
    }));

    const [blueprintRules] = await db.query(
        `SELECT b.id, b.topic, b.difficulty, b.question_count, b.points, b.sort_order,
                b.clo_id, b.bloom_level, c.code AS clo_code, c.description AS clo_description
         FROM quiz_blueprint_rules b
         LEFT JOIN course_clos c ON c.id = b.clo_id
         WHERE b.quiz_id = ?
         ORDER BY b.sort_order ASC, b.id ASC`,
        [quizId]
    );

    return {
        ...qRows[0],
        settings: settings[0] || {},
        questions: enhancedQuestions,
        blueprintRules,
    };
}

async function enableJoinCode(teacherId, quizId, {
    joinCode,
    expiresAt,
    maxUses,
}) {
    const normalizedExpiry = normalizeOptionalDate(expiresAt, 'Thời hạn mã tham gia');
    if (normalizedExpiry && normalizedExpiry.getTime() <= Date.now()) {
        const error = new Error('Thời hạn mã tham gia phải ở tương lai.');
        error.statusCode = 400;
        throw error;
    }
    const normalizedMaxUses = normalizeJoinMaxUses(maxUses);
    await db.query(
        `UPDATE quizzes
         SET join_code = ?,
             join_enabled = TRUE,
             join_expires_at = ?,
             join_max_uses = ?,
             access_type = 'code',
             quiz_type = 'exam'
         WHERE id = ?
           AND (
               created_by = ?
               OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
               OR class_id IN (SELECT cc.id FROM course_classes cc WHERE cc.teacher_id = ?)
           )`,
        [joinCode, normalizedExpiry, normalizedMaxUses, quizId, teacherId, teacherId, teacherId]
    );
}

async function disableJoinCode(teacherId, quizId) {
    await db.query(
        `UPDATE quizzes
         SET join_enabled = FALSE,
             access_type = CASE WHEN access_type = 'code' THEN 'private' ELSE access_type END
         WHERE id = ?
           AND (
               created_by = ?
               OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
               OR class_id IN (SELECT cc.id FROM course_classes cc WHERE cc.teacher_id = ?)
           )`,
        [quizId, teacherId, teacherId, teacherId]
    );
}

async function ensureTeacherCanManageQuizTarget(teacherId, { course_id, class_id } = {}, connection = db) {
    if (!course_id && !class_id) return;

    const [userRows] = await connection.query('SELECT role FROM users WHERE id = ? LIMIT 1', [teacherId]);
    if (userRows[0]?.role === 'admin') return;

    if (course_id) {
        const [courseAccess] = await connection.query(
            `SELECT c.id
             FROM courses c
             WHERE c.id = ?
               AND (
                   c.created_by = ?
                   OR EXISTS (
                       SELECT 1 FROM course_teacher_assignments cta
                       WHERE cta.course_id = c.id
                         AND cta.teacher_id = ?
                         AND cta.role IN ('instructor', 'primary_instructor', 'course_lead', 'author')
                   )
                   OR EXISTS (
                       SELECT 1 FROM course_classes cc
                       WHERE cc.course_id = c.id AND cc.teacher_id = ?
                   )
               )
             LIMIT 1`,
            [course_id, teacherId, teacherId, teacherId]
        );
        if (!courseAccess.length) {
            const error = new Error('Bạn không có quyền tạo hoặc gán đề thi cho học phần này.');
            error.statusCode = 403;
            error.code = 'QUIZ_COURSE_FORBIDDEN';
            throw error;
        }
    }

    if (class_id) {
        const [classAccess] = await connection.query(
            `SELECT cc.id, cc.course_id
             FROM course_classes cc
             JOIN courses c ON c.id = cc.course_id
             WHERE cc.id = ?
               AND (cc.teacher_id = ? OR c.created_by = ?)
             LIMIT 1`,
            [class_id, teacherId, teacherId]
        );
        if (!classAccess.length) {
            const error = new Error('Bạn không có quyền tạo hoặc gán đề thi cho lớp học phần này.');
            error.statusCode = 403;
            error.code = 'QUIZ_CLASS_FORBIDDEN';
            throw error;
        }
        if (course_id && Number(classAccess[0].course_id) !== Number(course_id)) {
            const error = new Error('Lớp học phần đã chọn không thuộc học phần của đề thi.');
            error.statusCode = 400;
            error.code = 'QUIZ_CLASS_COURSE_MISMATCH';
            throw error;
        }
    }
}

async function createQuiz(teacherId, {
    title,
    description,
    category_id,
    difficulty,
    duration,
    passing_score,
    status,
    settings,
    course_id,
    assessment_component_id,
    class_id,
    semester_id,
    exam_type,
    open_time,
    close_time,
    is_strict_roster,
    scope,
    parent_quiz_id,
}) {
    const openTime = normalizeOptionalDate(open_time, 'Thời gian mở ca thi') || null;
    const closeTime = normalizeOptionalDate(close_time, 'Thời gian đóng ca thi') || null;
    validateSchedule(openTime, closeTime);
    await ensureTeacherCanManageQuizTarget(teacherId, { course_id, class_id });

    let resolvedCategoryId = category_id ? Number(category_id) : null;
    if (!resolvedCategoryId) {
        const [defaultCats] = await db.query('SELECT id FROM quiz_categories WHERE is_active = TRUE ORDER BY id ASC LIMIT 1');
        if (defaultCats.length > 0) {
            resolvedCategoryId = defaultCats[0].id;
        }
    }

    const [result] = await db.query(`
        INSERT INTO quizzes (
            title, description, category_id, difficulty,
            duration, passing_score, status, created_by,
            course_id, assessment_component_id,
            class_id, semester_id, exam_type,
            open_time, close_time, is_strict_roster,
            scope, parent_quiz_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
        title.trim(),
        description?.trim() || null,
        resolvedCategoryId,
        difficulty || 'medium',
        duration || 20,
        passing_score ?? 40,
        status || 'draft',
        teacherId,
        course_id || null,
        assessment_component_id || null,
        class_id || null,
        semester_id || null,
        exam_type || 'quiz',
        openTime,
        closeTime,
        is_strict_roster !== undefined ? !!is_strict_roster : true,
        scope || 'class',
        parent_quiz_id || null,
    ]);

    const quizId = result.insertId;

    const {
        open_at,
        close_at,
        shuffle_questions = false,
        shuffle_options = false,
        scoring_policy = 'equal_weight_percent',
        negative_marking_rate = 0,
        max_attempts = 0,
        show_explanation = true,
        show_result_after,
        anti_cheat_enabled = false,
        max_tab_switches = 5,
        fullscreen_mode = false,
        violation_action = 'warn',
    } = settings || {};
    const openAt = normalizeOptionalDate(open_at, 'Thời gian mở bài') || openTime || null;
    const closeAt = normalizeOptionalDate(close_at, 'Thời gian đóng bài') || closeTime || null;
    validateSchedule(openAt, closeAt);
    const resultVisibility = normalizeResultVisibility(show_result_after, show_explanation);
    await db.query(`
        INSERT INTO quiz_settings (
            quiz_id, open_at, close_at, shuffle_questions, shuffle_options,
            scoring_policy, negative_marking_rate, max_attempts,
            show_result_after, show_explanation, anti_cheat_enabled, max_tab_switches,
            fullscreen_mode, violation_action
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
        quizId,
        openAt,
        closeAt,
        Boolean(shuffle_questions),
        Boolean(shuffle_options),
        scoring_policy,
        Number(negative_marking_rate || 0),
        max_attempts,
        resultVisibility,
        Boolean(show_explanation),
        Boolean(anti_cheat_enabled),
        Number(max_tab_switches) || 5,
        Boolean(fullscreen_mode),
        normalizeViolationAction(violation_action),
    ]);

    if ((status || 'draft') === 'published') {
        const resolvedClassId = class_id || null;
        if (resolvedClassId) {
            await safeNotifyClassStudents(resolvedClassId, {
                title: 'Bài kiểm tra mới cho lớp học phần',
                message: `Bài kiểm tra "${title.trim()}" đã được mở cho lớp của bạn.`,
                type: 'quiz',
                link: `/quiz/${quizId}`,
            });
        } else if (exam_type !== 'practice') {
            await safeNotifyStudents({
                title: 'Bài thi mới đã được mở',
                message: `Bài thi "${title.trim()}" đã sẵn sàng để làm.`,
                type: 'quiz',
                link: `/quiz/${quizId}`,
            });
        }
    }

    return quizId;
}

async function findOwnQuiz(teacherId, quizId, connection = db) {
    const [existing] = await connection.query(
        `SELECT id, title, status, scope, parent_quiz_id, course_id, assessment_component_id,
                class_id, semester_id, exam_type, open_time, close_time, is_strict_roster,
                access_type, quiz_type
         FROM quizzes
         WHERE id = ?
           AND (
               created_by = ?
               OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
               OR class_id IN (SELECT cc.id FROM course_classes cc WHERE cc.teacher_id = ?)
           )`,
        [quizId, teacherId, teacherId, teacherId]
    );
    return existing[0] || null;
}

async function updateQuiz(teacherId, quizId, {
    title,
    description,
    category_id,
    difficulty,
    duration,
    passing_score,
    status,
    settings,
    course_id,
    assessment_component_id,
    class_id,
    semester_id,
    exam_type,
    open_time,
    close_time,
    is_strict_roster,
}, previousQuiz) {
    if (open_time !== undefined || close_time !== undefined) {
        const resolvedOpen = open_time !== undefined
            ? (normalizeOptionalDate(open_time, 'Thời gian mở ca thi') || null)
            : previousQuiz.open_time;
        const resolvedClose = close_time !== undefined
            ? (normalizeOptionalDate(close_time, 'Thời gian đóng ca thi') || null)
            : previousQuiz.close_time;
        validateSchedule(
            resolvedOpen ? new Date(resolvedOpen) : null,
            resolvedClose ? new Date(resolvedClose) : null
        );
    }

    if (course_id !== undefined || class_id !== undefined) {
        await ensureTeacherCanManageQuizTarget(teacherId, {
            course_id: course_id !== undefined ? course_id : previousQuiz?.course_id,
            class_id: class_id !== undefined ? class_id : previousQuiz?.class_id,
        });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const updateFields = [
            'title = COALESCE(?, title)',
            'description = ?',
            'category_id = COALESCE(?, category_id)',
            'difficulty = COALESCE(?, difficulty)',
            'duration = COALESCE(?, duration)',
            'passing_score = COALESCE(?, passing_score)',
            'status = COALESCE(?, status)',
            'join_enabled = CASE WHEN ? = \'archived\' THEN FALSE ELSE join_enabled END',
            'access_type = CASE WHEN ? = \'archived\' AND access_type = \'code\' THEN \'private\' ELSE access_type END',
        ];
        const updateParams = [
            title?.trim(),
            description?.trim() || null,
            category_id,
            difficulty,
            duration,
            passing_score,
            status,
            status || null,
            status || null,
        ];

        if (course_id !== undefined) {
            updateFields.push('course_id = ?');
            updateParams.push(course_id || null);
        }
        if (assessment_component_id !== undefined) {
            updateFields.push('assessment_component_id = ?');
            updateParams.push(assessment_component_id || null);
        }
        if (class_id !== undefined) {
            updateFields.push('class_id = ?');
            updateParams.push(class_id || null);
        }
        if (semester_id !== undefined) {
            updateFields.push('semester_id = ?');
            updateParams.push(semester_id || null);
        }
        if (exam_type !== undefined) {
            updateFields.push('exam_type = ?');
            updateParams.push(exam_type || 'quiz');
        }
        if (open_time !== undefined) {
            const parsedOpenTime = normalizeOptionalDate(open_time, 'Thời gian mở ca thi') || null;
            updateFields.push('open_time = ?');
            updateParams.push(parsedOpenTime);
        }
        if (close_time !== undefined) {
            const parsedCloseTime = normalizeOptionalDate(close_time, 'Thời gian đóng ca thi') || null;
            updateFields.push('close_time = ?');
            updateParams.push(parsedCloseTime);
        }
        if (is_strict_roster !== undefined) {
            updateFields.push('is_strict_roster = ?');
            updateParams.push(Boolean(is_strict_roster));
        }

        updateParams.push(quizId);

        await connection.query(`
            UPDATE quizzes
            SET ${updateFields.join(', ')}
            WHERE id = ?
        `, updateParams);

        const effectiveComponentId = assessment_component_id !== undefined
            ? assessment_component_id
            : previousQuiz.assessment_component_id;

        if (status === 'published' && effectiveComponentId) {
            await validateQuizCloCoverage(quizId, effectiveComponentId, connection);
        }

        if (settings) {
            const {
                open_at,
                close_at,
                shuffle_questions,
                shuffle_options,
                scoring_policy,
                negative_marking_rate,
                max_attempts,
                show_explanation,
                show_result_after,
                anti_cheat_enabled,
                max_tab_switches,
                fullscreen_mode,
                violation_action,
            } = settings;
            const [currentSettingsRows] = await connection.query(
                `SELECT open_at, close_at
                 FROM quiz_settings
                 WHERE quiz_id = ?
                 LIMIT 1
                 FOR UPDATE`,
                [quizId]
            );
            const currentSettings = currentSettingsRows[0] || {};
            const parsedOpenAt = normalizeOptionalDate(open_at, 'Thời gian mở bài');
            const parsedCloseAt = normalizeOptionalDate(close_at, 'Thời gian đóng bài');
            const resolvedOpenAt = parsedOpenAt === undefined ? currentSettings.open_at : parsedOpenAt;
            const resolvedCloseAt = parsedCloseAt === undefined ? currentSettings.close_at : parsedCloseAt;
            validateSchedule(
                resolvedOpenAt ? new Date(resolvedOpenAt) : null,
                resolvedCloseAt ? new Date(resolvedCloseAt) : null
            );
            const resultVisibility = show_result_after !== undefined
                ? normalizeResultVisibility(show_result_after, show_explanation !== false)
                : null;
            await connection.query(`
                UPDATE quiz_settings
                SET open_at = ?,
                    close_at = ?,
                    shuffle_questions = COALESCE(?, shuffle_questions),
                    shuffle_options = COALESCE(?, shuffle_options),
                    scoring_policy = COALESCE(?, scoring_policy),
                    negative_marking_rate = COALESCE(?, negative_marking_rate),
                    max_attempts = COALESCE(?, max_attempts),
                    show_result_after = COALESCE(?, show_result_after),
                    show_explanation = COALESCE(?, show_explanation),
                    anti_cheat_enabled = COALESCE(?, anti_cheat_enabled),
                    max_tab_switches = COALESCE(?, max_tab_switches),
                    fullscreen_mode = COALESCE(?, fullscreen_mode),
                    violation_action = COALESCE(?, violation_action)
                WHERE quiz_id = ?
            `, [
                resolvedOpenAt || null,
                resolvedCloseAt || null,
                shuffle_questions !== undefined ? Boolean(shuffle_questions) : null,
                shuffle_options !== undefined ? Boolean(shuffle_options) : null,
                scoring_policy || null,
                negative_marking_rate !== undefined ? Number(negative_marking_rate) : null,
                max_attempts !== undefined ? max_attempts : null,
                resultVisibility,
                show_explanation !== undefined ? Boolean(show_explanation) : null,
                anti_cheat_enabled !== undefined ? Boolean(anti_cheat_enabled) : null,
                max_tab_switches !== undefined ? (Number(max_tab_switches) || 5) : null,
                fullscreen_mode !== undefined ? Boolean(fullscreen_mode) : null,
                violation_action !== undefined ? normalizeViolationAction(violation_action) : null,
                quizId,
            ]);
        }

        await connection.commit();
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }

    if (
        status === 'published'
        && previousQuiz.status !== 'published'
    ) {
        const resolvedClassId = class_id !== undefined ? (class_id || null) : (previousQuiz.class_id || null);
        if (resolvedClassId) {
            await safeNotifyClassStudents(resolvedClassId, {
                title: 'Bài kiểm tra mới cho lớp học phần',
                message: `Bài kiểm tra "${title?.trim() || previousQuiz.title}" đã được xuất bản cho lớp của bạn.`,
                type: 'quiz',
                link: `/quiz/${quizId}`,
            });
        } else if (previousQuiz.access_type === 'public' || previousQuiz.quiz_type === 'practice') {
            await safeNotifyStudents({
                title: 'Bài thi mới đã được mở',
                message: `Bài thi "${title?.trim() || previousQuiz.title}" đã được xuất bản.`,
                type: 'quiz',
                link: `/quiz/${quizId}`,
            });
        }
    }
}

async function releaseQuizResults(quizId, quizTitle) {
    await db.query(
        `INSERT INTO quiz_settings (quiz_id, show_result_after, show_explanation)
         VALUES (?, 'immediately', TRUE)
         ON CONFLICT (quiz_id) DO UPDATE SET
            show_result_after = 'immediately',
            show_explanation = TRUE`,
        [quizId]
    );

    // Đồng bộ mở khóa luôn bản snapshot cấu hình của mọi lượt đã làm để reviewAttempt trả điểm & đáp án ngay.
    await db.query(
        `UPDATE attempt_config_snapshots
         SET show_result_after = 'immediately',
             show_explanation = TRUE
         WHERE attempt_id IN (
             SELECT id FROM quiz_attempts WHERE quiz_id = ?
         )`,
        [quizId]
    );

    const [studentRows] = await db.query(
        `SELECT DISTINCT user_id
         FROM quiz_attempts
         WHERE quiz_id = ? AND status = 'submitted'`,
        [quizId]
    );
    const studentIds = studentRows.map((row) => row.user_id);

    await safeCreateNotifications(studentIds, {
        title: 'Điểm bài thi đã được công bố',
        message: `Giảng viên đã trả điểm và đáp án cho bài "${quizTitle}".`,
        type: 'quiz',
        link: '/dashboard?tab=history',
    });

    return studentIds.length;
}

async function deleteQuiz(quizId) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [quizRows] = await connection.query(
            'SELECT id FROM quizzes WHERE id = ? LIMIT 1 FOR UPDATE',
            [quizId]
        );
        if (!quizRows.length) {
            const error = new Error('Không tìm thấy bài thi.');
            error.statusCode = 404;
            throw error;
        }

        const [attemptRows] = await connection.query(
            'SELECT COUNT(*) AS total FROM quiz_attempts WHERE quiz_id = ?',
            [quizId]
        );
        if (Number(attemptRows[0]?.total || 0) > 0) {
            const error = new Error('Bài thi đã có lượt làm và không thể xóa vĩnh viễn. Hãy lưu trữ bài thi.');
            error.statusCode = 409;
            error.code = 'QUIZ_HAS_ATTEMPTS';
            throw error;
        }

        await connection.query('DELETE FROM quizzes WHERE id = ?', [quizId]);
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function setQuizQuestions(quizId, questionIds, options = {}) {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        await connection.query(
            'SELECT id FROM quizzes WHERE id = ? LIMIT 1 FOR UPDATE',
            [quizId]
        );
        const [currentRows] = await connection.query(
            `SELECT question_id, score
             FROM quiz_questions
             WHERE quiz_id = ?
             ORDER BY order_number ASC, id ASC
             FOR UPDATE`,
            [quizId]
        );
        const currentIds = currentRows.map((row) => Number(row.question_id));
        const nextIds = questionIds.map((questionId) => Number(questionId));
        const blueprintRules = Array.isArray(options.blueprintRules)
            ? options.blueprintRules
            : [];
        const [currentBlueprintRows] = await connection.query(
            `SELECT topic, difficulty, question_count, points, clo_id, bloom_level
             FROM quiz_blueprint_rules
             WHERE quiz_id = ?
             ORDER BY sort_order ASC, id ASC
             FOR UPDATE`,
            [quizId]
        );
        const nextBlueprintSignature = JSON.stringify(blueprintRules.map((rule) => ({
            topic: String(rule.topic || '').trim() || null,
            difficulty: rule.difficulty,
            question_count: Number(rule.questionCount),
            points: Number(rule.points || 1),
            clo_id: rule.clo_id ? Number(rule.clo_id) : null,
            bloom_level: rule.bloom_level || null,
        })));
        const currentBlueprintSignature = JSON.stringify(currentBlueprintRows.map((rule) => ({
            topic: rule.topic || null,
            difficulty: rule.difficulty,
            question_count: Number(rule.question_count),
            points: Number(rule.points),
            clo_id: rule.clo_id ? Number(rule.clo_id) : null,
            bloom_level: rule.bloom_level || null,
        })));
        const scoreByQuestion = new Map(
            (options.questions || []).map((question) => [
                Number(question.id),
                Number(question.score || 1),
            ])
        );
        const scoresChanged = scoreByQuestion.size > 0
            && currentRows.some((row) => (
                Number(row.score || 1) !== (scoreByQuestion.get(Number(row.question_id)) || 1)
            ));
        const changed = currentIds.length !== nextIds.length
            || currentIds.some((questionId, index) => questionId !== nextIds[index])
            || nextBlueprintSignature !== currentBlueprintSignature
            || scoresChanged;

        if (!changed) {
            await connection.commit();
            return { changed: false };
        }

        await connection.query(`DELETE FROM quiz_questions WHERE quiz_id = ?`, [quizId]);
        await connection.query('DELETE FROM quiz_blueprint_rules WHERE quiz_id = ?', [quizId]);

        for (let i = 0; i < questionIds.length; i++) {
            await connection.query(
                `INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
                 VALUES (?, ?, ?, ?)`,
                [quizId, questionIds[i], i + 1, scoreByQuestion.get(Number(questionIds[i])) || 1]
            );
        }

        for (let i = 0; i < blueprintRules.length; i += 1) {
            const rule = blueprintRules[i];
            await connection.query(
                `INSERT INTO quiz_blueprint_rules
                    (quiz_id, topic, difficulty, question_count, points, sort_order, clo_id, bloom_level)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    quizId,
                    String(rule.topic || '').trim() || null,
                    rule.difficulty,
                    Number(rule.questionCount),
                    Number(rule.points || 1),
                    i + 1,
                    rule.clo_id ? Number(rule.clo_id) : null,
                    rule.bloom_level || null,
                ]
            );
        }

        const questionCount = blueprintRules.length
            ? blueprintRules.reduce((total, rule) => total + Number(rule.questionCount), 0)
            : questionIds.length;
        await connection.query(`UPDATE quizzes SET question_count = ? WHERE id = ?`, [questionCount, quizId]);
        await incrementQuizContentVersions([quizId], connection);
        await connection.commit();
        return { changed: true };
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

const QUESTION_TYPE_LABELS = {
    single_choice: 'Trắc nghiệm đơn',
    multiple_choice: 'Nhiều đáp án',
    true_false: 'Đúng / Sai',
    fill_blank: 'Điền khuyết',
};

async function validateQuizCloCoverage(quizId, assessmentComponentId, connection = db) {
    if (!assessmentComponentId) {
        return { valid: true, missingClos: [], warnings: [] };
    }

    const [allocations] = await connection.query(
        `SELECT cca.clo_id, cca.percent AS allocated_weight, c.code, c.description, c.bloom_level
         FROM component_clo_allocations cca
         JOIN course_clos c ON c.id = cca.clo_id
         WHERE cca.component_id = ? AND cca.percent > 0
         ORDER BY c.sort_order ASC, c.id ASC`,
        [assessmentComponentId]
    );

    if (!allocations.length) {
        return { valid: true, missingClos: [], warnings: [] };
    }

    const [quizQuestions] = await connection.query(
        `SELECT qq.question_id, qq.order_number, qq.score,
                q.question_type, q.content, q.bloom_level,
                qc.clo_id, qc.weight AS clo_weight,
                c.code AS clo_code, c.description AS clo_description
         FROM quiz_questions qq
         JOIN questions q ON q.id = qq.question_id
         LEFT JOIN question_clos qc ON qc.question_id = q.id
         LEFT JOIN course_clos c ON c.id = qc.clo_id
         WHERE qq.quiz_id = ?
         ORDER BY qq.order_number ASC`,
        [quizId]
    );

    const [blueprintRules] = await connection.query(
        `SELECT b.id, b.clo_id, b.bloom_level, b.question_count, b.points,
                c.code AS clo_code, c.description AS clo_description
         FROM quiz_blueprint_rules b
         LEFT JOIN course_clos c ON c.id = b.clo_id
         WHERE b.quiz_id = ?`,
        [quizId]
    );

    const coveredCloIds = new Set();
    const cloPointsMap = new Map();
    let totalQuizPoints = 0;
    const seenQuestionPoints = new Map();
    const assignedQuestionIds = new Set();
    const allQuestionIds = new Set();

    for (const q of quizQuestions) {
        const qId = Number(q.question_id);
        const score = Number(q.score || 1);
        allQuestionIds.add(qId);
        if (!seenQuestionPoints.has(qId)) {
            seenQuestionPoints.set(qId, score);
            totalQuizPoints += score;
        }
        if (q.clo_id) {
            assignedQuestionIds.add(qId);
            coveredCloIds.add(Number(q.clo_id));
            const cloWeightFactor = Number(q.clo_weight || 100) / 100;
            const pts = score * cloWeightFactor;
            cloPointsMap.set(Number(q.clo_id), (cloPointsMap.get(Number(q.clo_id)) || 0) + pts);
        }
    }

    for (const rule of blueprintRules) {
        const rulePoints = Number(rule.question_count || 0) * Number(rule.points || 1);
        totalQuizPoints += rulePoints;
        if (rule.clo_id) {
            coveredCloIds.add(Number(rule.clo_id));
            cloPointsMap.set(Number(rule.clo_id), (cloPointsMap.get(Number(rule.clo_id)) || 0) + rulePoints);
        }
    }

    const missingClos = [];
    const warnings = [];

    for (const alloc of allocations) {
        if (!coveredCloIds.has(Number(alloc.clo_id))) {
            missingClos.push({
                cloId: alloc.clo_id,
                code: alloc.code,
                description: alloc.description,
            });
        }
    }

    if (missingClos.length > 0) {
        const error = new Error(`CLO ${missingClos[0].code} của thành phần đánh giá chưa có câu hỏi nào đo lường trong đề thi.`);
        error.statusCode = 400;
        error.code = 'CLO_PUBLISH_GUARD_FAILED';
        error.details = { missingClos };
        throw error;
    }

    const unassignedQuestionCount = [...allQuestionIds].filter((id) => !assignedQuestionIds.has(id)).length;
    if (unassignedQuestionCount > 0 && !blueprintRules.length) {
        warnings.push({
            type: 'QZ-02',
            message: `Có ${unassignedQuestionCount} câu hỏi trong đề thi chưa được gắn Chuẩn đầu ra (CLO).`,
        });
    }

    if (totalQuizPoints > 0) {
        for (const alloc of allocations) {
            const actualPoints = cloPointsMap.get(Number(alloc.clo_id)) || 0;
            const actualWeightPercent = (actualPoints / totalQuizPoints) * 100;
            const allocatedWeight = Number(alloc.allocated_weight);
            const delta = Math.abs(actualWeightPercent - allocatedWeight);
            if (delta > 5) {
                warnings.push({
                    type: 'QZ-03',
                    cloCode: alloc.code,
                    allocatedWeight,
                    actualWeightPercent: Math.round(actualWeightPercent * 10) / 10,
                    message: `Trọng số CLO ${alloc.code} trong đề (${actualWeightPercent.toFixed(1)}%) lệch quá 5% so với phân bổ đề cương (${allocatedWeight}%).`,
                });
            }
        }
    }

    return {
        valid: missingClos.length === 0,
        missingClos,
        warnings,
    };
}

async function getQuizCloMatrix(teacherId, quizId) {
    const quiz = await ensureTeacherOwnsQuiz(teacherId, quizId);
    if (!quiz) {
        const error = new Error('Không tìm thấy bài thi.');
        error.statusCode = 404;
        throw error;
    }

    const [quizRows] = await db.query(
        `SELECT q.id, q.title, q.course_id, q.assessment_component_id,
                c.code AS course_code, c.name AS course_name,
                ac.name AS component_name, ac.group_type AS component_group
         FROM quizzes q
         LEFT JOIN courses c ON c.id = q.course_id
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         WHERE q.id = ?`,
        [quizId]
    );
    const quizMeta = quizRows[0] || {};

    const [allocations] = quizMeta.assessment_component_id ? await db.query(
        `SELECT cca.clo_id, cca.percent AS allocated_weight, c.code, c.description, c.bloom_level, c.sort_order
         FROM component_clo_allocations cca
         JOIN course_clos c ON c.id = cca.clo_id
         WHERE cca.component_id = ?
         ORDER BY c.sort_order ASC, c.id ASC`,
        [quizMeta.assessment_component_id]
    ) : [[]];

    const [quizQuestions] = await db.query(
        `SELECT qq.question_id, qq.order_number, qq.score,
                q.question_type, q.content, q.bloom_level,
                qc.clo_id, qc.weight AS clo_weight,
                c.code AS clo_code, c.description AS clo_description
         FROM quiz_questions qq
         JOIN questions q ON q.id = qq.question_id
         LEFT JOIN question_clos qc ON qc.question_id = q.id
         LEFT JOIN course_clos c ON c.id = qc.clo_id
         WHERE qq.quiz_id = ?
         ORDER BY qq.order_number ASC`,
        [quizId]
    );

    const [blueprintRules] = await db.query(
        `SELECT b.id, b.clo_id, b.bloom_level, b.difficulty, b.topic, b.question_count, b.points,
                c.code AS clo_code, c.description AS clo_description
         FROM quiz_blueprint_rules b
         LEFT JOIN course_clos c ON c.id = b.clo_id
         WHERE b.quiz_id = ?
         ORDER BY b.sort_order ASC, b.id ASC`,
        [quizId]
    );

    let totalQuizPoints = 0;
    const cloMap = new Map();
    const seenQuestionPoints = new Map();

    for (const alloc of allocations) {
        cloMap.set(Number(alloc.clo_id), {
            cloId: Number(alloc.clo_id),
            cloCode: alloc.code,
            cloDescription: alloc.description,
            bloomLevel: alloc.bloom_level,
            allocatedWeight: Number(alloc.allocated_weight),
            questionTypes: new Set(),
            questionNumbers: [],
            questionCount: 0,
            maxPoints: 0,
        });
    }

    for (const q of quizQuestions) {
        const qId = Number(q.question_id);
        const score = Number(q.score || 1);
        if (!seenQuestionPoints.has(qId)) {
            seenQuestionPoints.set(qId, score);
            totalQuizPoints += score;
        }
        if (q.clo_id) {
            const cloId = Number(q.clo_id);
            if (!cloMap.has(cloId)) {
                cloMap.set(cloId, {
                    cloId,
                    cloCode: q.clo_code || `CLO #${cloId}`,
                    cloDescription: q.clo_description || '',
                    bloomLevel: q.bloom_level || '',
                    allocatedWeight: 0,
                    questionTypes: new Set(),
                    questionNumbers: [],
                    questionCount: 0,
                    maxPoints: 0,
                });
            }
            const item = cloMap.get(cloId);
            const factor = Number(q.clo_weight || 100) / 100;
            item.maxPoints += score * factor;
            item.questionCount += 1;
            item.questionNumbers.push(q.order_number);
            const typeLabel = QUESTION_TYPE_LABELS[q.question_type] || q.question_type || 'Trắc nghiệm đơn';
            item.questionTypes.add(typeLabel);
        }
    }

    for (const rule of blueprintRules) {
        const pts = Number(rule.question_count || 0) * Number(rule.points || 1);
        totalQuizPoints += pts;
        if (rule.clo_id) {
            const cloId = Number(rule.clo_id);
            if (!cloMap.has(cloId)) {
                cloMap.set(cloId, {
                    cloId,
                    cloCode: rule.clo_code || `CLO #${cloId}`,
                    cloDescription: rule.clo_description || '',
                    bloomLevel: rule.bloom_level || '',
                    allocatedWeight: 0,
                    questionTypes: new Set(),
                    questionNumbers: [],
                    questionCount: 0,
                    maxPoints: 0,
                });
            }
            const item = cloMap.get(cloId);
            item.maxPoints += pts;
            item.questionCount += Number(rule.question_count || 0);
            item.questionNumbers.push(`${rule.question_count} câu (Ma trận)`);
            item.questionTypes.add('Trắc nghiệm (Ma trận)');
        }
    }

    const matrix = Array.from(cloMap.values()).map((item) => {
        const weightPercent = totalQuizPoints > 0 ? (item.maxPoints / totalQuizPoints) * 100 : 0;
        const delta = item.allocatedWeight > 0 ? weightPercent - item.allocatedWeight : 0;
        const status = item.maxPoints <= 0 ? 'missing' : Math.abs(delta) > 5 ? 'warning' : 'covered';

        return {
            cloId: item.cloId,
            cloCode: item.cloCode,
            cloDescription: item.cloDescription,
            bloomLevel: item.bloomLevel,
            questionTypes: Array.from(item.questionTypes).join(', ') || 'Chưa có',
            weightPercent: Math.round(weightPercent * 10) / 10,
            allocatedWeight: item.allocatedWeight,
            weightDelta: Math.round(delta * 10) / 10,
            questionNumbers: item.questionNumbers.length
                ? (item.questionNumbers[0]?.toString().includes('Ma trận')
                    ? item.questionNumbers.join(', ')
                    : `Câu ${item.questionNumbers.join(', ')}`)
                : 'Chưa có câu hỏi',
            questionCount: item.questionCount,
            maxPoints: Math.round(item.maxPoints * 100) / 100,
            status,
        };
    });

    const missingClos = matrix.filter((row) => row.status === 'missing' && row.allocatedWeight > 0);
    const warnings = [];

    const unassignedCount = quizQuestions.filter((q) => !q.clo_id).length;
    if (unassignedCount > 0 && !blueprintRules.length) {
        warnings.push({
            type: 'QZ-02',
            message: `Có ${unassignedCount} câu hỏi trong đề thi chưa được gắn Chuẩn đầu ra (CLO).`,
        });
    }

    matrix.forEach((row) => {
        if (row.allocatedWeight > 0 && Math.abs(row.weightDelta) > 5) {
            warnings.push({
                type: 'QZ-03',
                message: `Trọng số CLO ${row.cloCode} (${row.weightPercent}%) lệch ${row.weightDelta > 0 ? '+' : ''}${row.weightDelta}% so với phân bổ đề cương (${row.allocatedWeight}%).`,
            });
        }
    });

    return {
        quiz: {
            id: quizId,
            title: quiz.title,
            courseCode: quizMeta.course_code,
            courseName: quizMeta.course_name,
            componentName: quizMeta.component_name,
            componentGroup: quizMeta.component_group,
            totalQuizPoints: Math.round(totalQuizPoints * 100) / 100,
            totalQuestions: seenQuestionPoints.size || blueprintRules.reduce((s, r) => s + Number(r.question_count || 0), 0),
        },
        matrix,
        summary: {
            isFullyCovered: missingClos.length === 0,
            missingCount: missingClos.length,
            warningCount: warnings.length,
            missingClos,
            warnings,
        },
    };
}

async function checkBlueprintAvailability(teacherId, { courseId = null, categoryId = null, rules = [] }) {
    const results = [];
    for (let index = 0; index < rules.length; index += 1) {
        const rule = rules[index];
        const reqCount = Number(rule.questionCount || rule.count || 1);

        const cloJoin = rule.clo_id ? 'JOIN question_clos qc ON qc.question_id = q.id AND qc.clo_id = ?' : '';
        const bloomCondition = rule.bloom_level && rule.bloom_level !== 'all' ? 'AND q.bloom_level = ?' : '';
        const topicCondition = rule.topic ? 'AND q.topic = ?' : '';
        const difficultyCondition = rule.difficulty && rule.difficulty !== 'all' ? 'AND q.difficulty = ?' : '';

        let scopeCondition = '';
        const scopeParams = [];
        if (courseId) {
            scopeCondition = 'AND q.course_id = ?';
            scopeParams.push(Number(courseId));
        } else if (categoryId) {
            scopeCondition = 'AND q.category_id = ?';
            scopeParams.push(Number(categoryId));
        }

        const parameters = [
            ...(rule.clo_id ? [Number(rule.clo_id)] : []),
            teacherId,
            teacherId,
            teacherId,
            teacherId,
            ...scopeParams,
            ...(rule.difficulty && rule.difficulty !== 'all' ? [rule.difficulty] : []),
            ...(rule.topic ? [rule.topic] : []),
            ...(rule.bloom_level && rule.bloom_level !== 'all' ? [rule.bloom_level] : []),
        ];

        const [rows] = await db.query(
            `SELECT COUNT(DISTINCT q.id) AS total
             FROM questions q
             ${cloJoin}
             WHERE (
                 q.created_by = ?
                 OR EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ?)
                 OR EXISTS (SELECT 1 FROM courses c WHERE c.id = q.course_id AND c.created_by = ?)
                 OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
             )
               ${scopeCondition}
               ${difficultyCondition}
               AND q.status = 'active'
               AND COALESCE(q.review_status, 'approved') = 'approved'
               ${topicCondition}
               ${bloomCondition}`,
            parameters
        );

        const availableCount = Number(rows[0]?.total || 0);
        results.push({
            index,
            requiredCount: reqCount,
            availableCount,
            isSufficient: availableCount >= reqCount,
            shortage: Math.max(reqCount - availableCount, 0),
        });
    }
    return results;
}

async function generateBlueprintSamplePreview(teacherId, { courseId = null, categoryId = null, rules = [] }) {
    const selectedRows = [];
    const selectedIds = [];

    for (const rule of rules) {
        const exclusions = selectedIds.length ? 'AND q.id NOT IN (?)' : '';
        const cloJoin = rule.clo_id ? 'JOIN question_clos qc ON qc.question_id = q.id AND qc.clo_id = ?' : '';
        const bloomCondition = rule.bloom_level && rule.bloom_level !== 'all' ? 'AND q.bloom_level = ?' : '';
        const topicCondition = rule.topic ? 'AND q.topic = ?' : '';
        const difficultyCondition = rule.difficulty && rule.difficulty !== 'all' ? 'AND q.difficulty = ?' : '';

        let scopeCondition = '';
        const scopeParams = [];
        if (courseId) {
            scopeCondition = 'AND q.course_id = ?';
            scopeParams.push(Number(courseId));
        } else if (categoryId) {
            scopeCondition = 'AND q.category_id = ?';
            scopeParams.push(Number(categoryId));
        }

        const count = Number(rule.questionCount || rule.count || 1);
        const parameters = [
            Number(rule.points || rule.target_score || 1),
            ...(rule.clo_id ? [Number(rule.clo_id)] : []),
            teacherId,
            teacherId,
            teacherId,
            teacherId,
            ...scopeParams,
            ...(rule.difficulty && rule.difficulty !== 'all' ? [rule.difficulty] : []),
            ...(rule.topic ? [rule.topic] : []),
            ...(rule.bloom_level && rule.bloom_level !== 'all' ? [rule.bloom_level] : []),
            ...(selectedIds.length ? [selectedIds] : []),
            count,
        ];

        const [rows] = await db.query(
            `SELECT q.id, q.content, q.question_type, q.difficulty, q.explanation,
                    q.bloom_level, ? AS score
             FROM questions q
             ${cloJoin}
             WHERE (
                 q.created_by = ?
                 OR EXISTS (SELECT 1 FROM course_teacher_assignments cta WHERE cta.course_id = q.course_id AND cta.teacher_id = ?)
                 OR EXISTS (SELECT 1 FROM courses c WHERE c.id = q.course_id AND c.created_by = ?)
                 OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
             )
               ${scopeCondition}
               ${difficultyCondition}
               AND q.status = 'active'
               AND COALESCE(q.review_status, 'approved') = 'approved'
               ${topicCondition}
               ${bloomCondition}
               ${exclusions}
             ORDER BY RANDOM()
             LIMIT ?`,
            parameters
        );

        rows.forEach((row) => {
            selectedIds.push(Number(row.id));
            selectedRows.push({
                ...row,
                ruleCloId: rule.clo_id || null,
                ruleBloom: rule.bloom_level || null,
            });
        });
    }

    if (!selectedRows.length) {
        return [];
    }

    const qIds = selectedRows.map((r) => r.id);
    const [optRows] = await db.query(
        `SELECT id, question_id, option_text, is_correct, sort_order
         FROM question_options
         WHERE question_id IN (?)
         ORDER BY sort_order ASC, id ASC`,
        [qIds]
    );

    const [cloRows] = await db.query(
        `SELECT qc.question_id, qc.clo_id, qc.weight, c.code, c.description, c.bloom_level
         FROM question_clos qc
         JOIN course_clos c ON c.id = qc.clo_id
         WHERE qc.question_id IN (?)`,
        [qIds]
    );

    const optionsByQ = new Map();
    optRows.forEach((o) => {
        if (!optionsByQ.has(o.question_id)) optionsByQ.set(o.question_id, []);
        optionsByQ.get(o.question_id).push({
            id: o.id,
            text: o.option_text,
            option_text: o.option_text,
            correct: !!o.is_correct,
            is_correct: !!o.is_correct,
        });
    });

    const closByQ = new Map();
    cloRows.forEach((c) => {
        if (!closByQ.has(c.question_id)) closByQ.set(c.question_id, []);
        closByQ.get(c.question_id).push(c);
    });

    return selectedRows.map((q, idx) => ({
        id: q.id,
        content: q.content,
        question_type: q.question_type,
        difficulty: q.difficulty,
        bloom_level: q.bloom_level,
        explanation: q.explanation,
        score: q.score,
        order_number: idx + 1,
        options: optionsByQ.get(q.id) || [],
        clos: closByQ.get(q.id) || [],
    }));
}

async function scheduleCommonQuizForClass(teacherId, commonQuizId, {
    class_id,
    open_time,
    close_time,
    duration,
    exam_type,
    is_strict_roster,
}) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [quizRows] = await connection.query(
            `SELECT q.*, qs.shuffle_questions, qs.shuffle_options, qs.scoring_policy,
                    qs.negative_marking_rate, qs.max_attempts, qs.show_result_after,
                    qs.show_explanation, qs.anti_cheat_enabled, qs.max_tab_switches,
                    qs.fullscreen_mode, qs.violation_action
             FROM quizzes q
             LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
             WHERE q.id = ? AND q.scope = 'common'`,
            [commonQuizId]
        );
        if (!quizRows.length) {
            const err = new Error('Không tìm thấy đề thi chung.');
            err.statusCode = 404;
            throw err;
        }
        const commonQuiz = quizRows[0];

        const [classRows] = await connection.query(
            `SELECT cc.*, co.id AS course_id, co.name AS course_name, co.code AS course_code,
                    sem.id AS semester_id, sem.name AS semester_name
             FROM course_classes cc
             JOIN courses co ON co.id = cc.course_id
             JOIN academic_semesters sem ON sem.id = cc.semester_id
             WHERE cc.id = ? AND cc.course_id = ?
               AND (
                   cc.teacher_id = ?
                   OR co.created_by = ?
                   OR EXISTS (
                       SELECT 1 FROM course_teacher_assignments cta
                       WHERE cta.course_id = cc.course_id
                         AND cta.teacher_id = ?
                   )
                   OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
               )
             LIMIT 1`,
            [class_id, commonQuiz.course_id, teacherId, teacherId, teacherId, teacherId]
        );
        if (!classRows.length) {
            const err = new Error('Lớp học phần không hợp lệ hoặc bạn không được phân công giảng dạy lớp này.');
            err.statusCode = 403;
            throw err;
        }
        const classInfo = classRows[0];

        const openTime = normalizeOptionalDate(open_time, 'Thời gian mở bài') || null;
        const closeTime = normalizeOptionalDate(close_time, 'Thời gian đóng bài') || null;
        validateSchedule(openTime, closeTime);

        const { generateUniqueJoinCode } = require('./joinCode.service');
        const joinCode = await generateUniqueJoinCode(connection);

        const quizDuration = duration ? Number(duration) : (commonQuiz.duration || 45);
        const resolvedExamType = exam_type || commonQuiz.exam_type || 'quiz';
        const strictRoster = is_strict_roster !== undefined ? Boolean(is_strict_roster) : true;

        const [insertResult] = await connection.query(
            `INSERT INTO quizzes (
                title, description, category_id, difficulty,
                duration, passing_score, status, created_by,
                course_id, assessment_component_id,
                class_id, semester_id, exam_type,
                open_time, close_time, is_strict_roster,
                scope, parent_quiz_id, join_code, join_enabled,
                quiz_type, access_type
            )
            VALUES (?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'class', ?, ?, TRUE, ?, 'code')`,
            [
                `${commonQuiz.title} - ${classInfo.class_code}`,
                commonQuiz.description || null,
                commonQuiz.category_id,
                commonQuiz.difficulty || 'medium',
                quizDuration,
                commonQuiz.passing_score || 50,
                teacherId,
                commonQuiz.course_id,
                commonQuiz.assessment_component_id || null,
                class_id,
                classInfo.semester_id,
                resolvedExamType,
                openTime,
                closeTime,
                strictRoster,
                commonQuiz.id,
                joinCode,
                commonQuiz.quiz_type || 'standard',
            ]
        );

        const newQuizId = insertResult.insertId;

        await connection.query(
            `INSERT INTO quiz_settings (
                quiz_id, open_at, close_at, shuffle_questions, shuffle_options,
                scoring_policy, negative_marking_rate, max_attempts,
                show_result_after, show_explanation, anti_cheat_enabled,
                max_tab_switches, fullscreen_mode, violation_action
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                newQuizId,
                openTime,
                closeTime,
                Boolean(commonQuiz.shuffle_questions),
                Boolean(commonQuiz.shuffle_options),
                commonQuiz.scoring_policy || 'equal_weight_percent',
                Number(commonQuiz.negative_marking_rate || 0),
                commonQuiz.max_attempts || 1,
                commonQuiz.show_result_after || 'immediately',
                commonQuiz.show_explanation !== false,
                Boolean(commonQuiz.anti_cheat_enabled),
                Number(commonQuiz.max_tab_switches) || 5,
                Boolean(commonQuiz.fullscreen_mode),
                commonQuiz.violation_action || 'warn',
            ]
        );

        await connection.query(
            `INSERT INTO quiz_questions (quiz_id, question_id, order_number, score)
             SELECT ?, question_id, order_number, score
             FROM quiz_questions
             WHERE quiz_id = ?
             ORDER BY order_number ASC`,
            [newQuizId, commonQuiz.id]
        );

        await connection.query(
            `INSERT INTO quiz_blueprint_rules (
                quiz_id, topic, clo_id, bloom_level, difficulty, question_count, points, sort_order
            )
            SELECT ?, topic, clo_id, bloom_level, difficulty, question_count, points, sort_order
            FROM quiz_blueprint_rules
            WHERE quiz_id = ?
            ORDER BY sort_order ASC, id ASC`,
            [newQuizId, commonQuiz.id]
        );

        await connection.query(
            `UPDATE quizzes
             SET question_count = COALESCE(
                 NULLIF((SELECT COUNT(*) FROM quiz_questions WHERE quiz_id = ?), 0),
                 NULLIF((SELECT COALESCE(SUM(question_count), 0) FROM quiz_blueprint_rules WHERE quiz_id = ?), 0),
                 ?
             )
             WHERE id = ?`,
            [newQuizId, newQuizId, commonQuiz.question_count || 0, newQuizId]
        );

        await connection.commit();

        await safeNotifyClassStudents(class_id, {
            title: `Ca thi mới: ${commonQuiz.title}`,
            message: `Giảng viên đã lên lịch ca thi môn ${classInfo.course_name} (${classInfo.class_code}) từ đề chung.`,
            type: 'quiz',
            link: `/quiz/${newQuizId}`,
        });

        return {
            success: true,
            message: 'Đã lên lịch ca thi cho lớp học phần thành công.',
            quizId: newQuizId,
            joinCode,
        };
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

module.exports = {
    normalizeResultVisibility,
    normalizeOptionalDate,
    validateSchedule,
    normalizeJoinMaxUses,
    ensureTeacherOwnsQuiz,
    syncExpiredQuizzes,
    listQuizzes,
    getQuizDetail,
    enableJoinCode,
    disableJoinCode,
    createQuiz,
    findOwnQuiz,
    updateQuiz,
    releaseQuizResults,
    deleteQuiz,
    setQuizQuestions,
    validateQuizCloCoverage,
    getQuizCloMatrix,
    checkBlueprintAvailability,
    generateBlueprintSamplePreview,
    scheduleCommonQuizForClass,
};
