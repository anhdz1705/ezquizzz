const db = require('../../infrastructure/database/pool');
const subscriptionPolicy = require('../subscriptions/policy');
const { invalidateQuizApproval } = require('../community/approval.service');
const { incrementQuizContentVersions } = require('./versioning.service');
const {
    safeNotifyStudents,
    safeCreateNotifications,
} = require('../notifications/notifications.service');
const { normalizeViolationAction } = require('../../shared/antiCheatUtils');

/**
 * Quizzes module service — business rule + SQL chuyển NGUYÊN VĂN từ
 * teacherController (ARCH-015). Transaction giữ hand-rolled như bản gốc
 * (chưa có integration test riêng cho quiz CRUD — quy tắc adopt
 * withTransaction của ADR-0001). `ensureTeacherOwnsQuiz` được modules/reports
 * dùng lại ở PR sau.
 */

const RESULT_VISIBILITY_VALUES = new Set(['immediately', 'after_close', 'never']);

function normalizeResultVisibility(value, showExplanation = true) {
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
                q.community_status, q.content_version,
                (SELECT COUNT(*) FROM quiz_attempts qa
                 WHERE qa.quiz_id = q.id) AS attempt_count,
                (SELECT COUNT(*) FROM quiz_attempts qa
                 WHERE qa.quiz_id = q.id
                   AND qa.status = 'in_progress') AS in_progress_attempts,
                (SELECT COUNT(*) FROM quiz_participants qp
                 WHERE qp.quiz_id = q.id
                   AND qp.joined_by IN ('code', 'link')) AS join_use_count
         FROM quizzes q
         WHERE q.id = ? AND q.created_by = ?
         LIMIT 1`,
        [quizId, teacherId]
    );

    return rows[0] || null;
}

async function listQuizzes(teacherId, { limit, offset }) {
    const [[countRow], [rows]] = await Promise.all([
        db.query(`SELECT COUNT(*) AS total FROM quizzes WHERE created_by = ?`, [teacherId]),
        db.query(`
            SELECT q.id, q.title, q.category_id, c.name AS categoryName, q.difficulty,
                   q.question_count, q.duration, q.passing_score, q.status, q.created_at,
                    q.join_code, q.join_enabled, q.join_expires_at, q.access_type, q.quiz_type,
                    q.community_status, q.community_submission_note, q.community_admin_note,
                    q.community_submitted_at, q.community_reviewed_at, q.content_version,
                   (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts,
                   (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id) AS attemptCount,
                   (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='in_progress') AS inProgressAttempts
            FROM quizzes q
            JOIN quiz_categories c ON c.id = q.category_id
            WHERE q.created_by = ?
            ORDER BY q.created_at DESC
            LIMIT ? OFFSET ?
        `, [teacherId, limit, offset]),
    ]);
    const total = Number(countRow[0]?.total || 0);
    return { rows, total };
}

async function getQuizDetail(teacherId, quizId) {
    const [qRows] = await db.query(
        `SELECT q.*, c.name AS categoryName,
                (SELECT COUNT(*)
                 FROM quiz_attempts qa
                 WHERE qa.quiz_id = q.id
                   AND qa.status = 'in_progress') AS inProgressAttempts
         FROM quizzes q
         JOIN quiz_categories c ON c.id = q.category_id
         WHERE q.id = ? AND q.created_by = ?`,
        [quizId, teacherId]
    );
    if (!qRows.length) return null;

    const [settings] = await db.query(`SELECT * FROM quiz_settings WHERE quiz_id = ?`, [quizId]);
    const [questions] = await db.query(`
        SELECT q.id, q.content, q.difficulty, q.question_type, qq.order_number, qq.score
        FROM quiz_questions qq
        JOIN questions q ON q.id = qq.question_id
        WHERE qq.quiz_id = ?
        ORDER BY qq.order_number ASC
    `, [quizId]);

    const [blueprintRules] = await db.query(
        `SELECT id, topic, difficulty, question_count, points, sort_order
         FROM quiz_blueprint_rules
         WHERE quiz_id = ?
         ORDER BY sort_order ASC, id ASC`,
        [quizId]
    );

    return {
        ...qRows[0],
        settings: settings[0] || {},
        questions,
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
         WHERE id = ? AND created_by = ?`,
        [joinCode, normalizedExpiry, normalizedMaxUses, quizId, teacherId]
    );
}

async function disableJoinCode(teacherId, quizId) {
    await db.query(
        `UPDATE quizzes
         SET join_enabled = FALSE,
             access_type = CASE WHEN access_type = 'code' THEN 'private' ELSE access_type END
         WHERE id = ? AND created_by = ?`,
        [quizId, teacherId]
    );
}

async function createQuiz(teacherId, { title, description, category_id, difficulty, duration, passing_score, status, settings }) {
    const requestedSettings = settings || {};
    await subscriptionPolicy.assertCanCreateQuiz(teacherId);
    if (requestedSettings.anti_cheat_enabled) {
        await subscriptionPolicy.assertCanUseAdvancedAntiCheat(teacherId);
    }

    const [result] = await db.query(`
        INSERT INTO quizzes (title, description, category_id, difficulty, duration, passing_score, status, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [title.trim(), description?.trim() || null, category_id, difficulty || 'medium', duration || 20, passing_score || 60, status || 'draft', teacherId]);

    const quizId = result.insertId;

    // Save settings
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
    const openAt = normalizeOptionalDate(open_at, 'Thời gian mở bài') || null;
    const closeAt = normalizeOptionalDate(close_at, 'Thời gian đóng bài') || null;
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
        shuffle_questions ? 1 : 0,
        shuffle_options ? 1 : 0,
        scoring_policy,
        Number(negative_marking_rate || 0),
        max_attempts,
        resultVisibility,
        show_explanation ? 1 : 0,
        anti_cheat_enabled ? 1 : 0,
        Number(max_tab_switches) || 5,
        fullscreen_mode ? 1 : 0,
        normalizeViolationAction(violation_action),
    ]);

    if ((status || 'draft') === 'published') {
        await safeNotifyStudents({
            title: 'Bài thi mới đã được mở',
            message: `Bài thi "${title.trim()}" đã sẵn sàng để làm.`,
            type: 'quiz',
            link: `/quiz/${quizId}`,
        });
    }

    return quizId;
}

async function findOwnQuiz(teacherId, quizId, connection = db) {
    const [existing] = await connection.query(
        `SELECT id, title, status, community_status FROM quizzes WHERE id = ? AND created_by = ?`,
        [quizId, teacherId]
    );
    return existing[0] || null;
}

async function updateQuiz(teacherId, quizId, { title, description, category_id, difficulty, duration, passing_score, status, settings }, previousQuiz) {
    if (settings?.anti_cheat_enabled) {
        await subscriptionPolicy.assertCanUseAdvancedAntiCheat(teacherId);
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        await connection.query(`
            UPDATE quizzes
            SET title = COALESCE(?, title), description = ?, category_id = COALESCE(?, category_id),
                difficulty = COALESCE(?, difficulty), duration = COALESCE(?, duration),
                passing_score = COALESCE(?, passing_score), status = COALESCE(?, status),
                join_enabled = CASE WHEN ? = 'archived' THEN FALSE ELSE join_enabled END,
                access_type = CASE WHEN ? = 'archived' AND access_type = 'code' THEN 'private' ELSE access_type END
            WHERE id = ?
        `, [title?.trim(), description?.trim() || null, category_id, difficulty, duration, passing_score, status, status || null, status || null, quizId]);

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
                shuffle_questions !== undefined ? (shuffle_questions ? 1 : 0) : null,
                shuffle_options !== undefined ? (shuffle_options ? 1 : 0) : null,
                scoring_policy || null,
                negative_marking_rate !== undefined ? Number(negative_marking_rate) : null,
                max_attempts !== undefined ? max_attempts : null,
                resultVisibility,
                show_explanation !== undefined ? (show_explanation ? 1 : 0) : null,
                anti_cheat_enabled !== undefined ? (anti_cheat_enabled ? 1 : 0) : null,
                max_tab_switches !== undefined ? (Number(max_tab_switches) || 5) : null,
                fullscreen_mode !== undefined ? (fullscreen_mode ? 1 : 0) : null,
                violation_action !== undefined ? normalizeViolationAction(violation_action) : null,
                quizId
            ]);
        }

        await invalidateQuizApproval(quizId, connection);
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
        && !['pending', 'approved', 'rejected'].includes(previousQuiz.community_status)
    ) {
        await safeNotifyStudents({
            title: 'Bài thi mới đã được mở',
            message: `Bài thi "${title?.trim() || previousQuiz.title}" đã được xuất bản.`,
            type: 'quiz',
            link: `/quiz/${quizId}`,
        });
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
            `SELECT topic, difficulty, question_count, points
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
        })));
        const currentBlueprintSignature = JSON.stringify(currentBlueprintRows.map((rule) => ({
            topic: rule.topic || null,
            difficulty: rule.difficulty,
            question_count: Number(rule.question_count),
            points: Number(rule.points),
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
                    (quiz_id, topic, difficulty, question_count, points, sort_order)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    quizId,
                    String(rule.topic || '').trim() || null,
                    rule.difficulty,
                    Number(rule.questionCount),
                    Number(rule.points || 1),
                    i + 1,
                ]
            );
        }

        const questionCount = blueprintRules.length
            ? blueprintRules.reduce((total, rule) => total + Number(rule.questionCount), 0)
            : questionIds.length;
        await connection.query(`UPDATE quizzes SET question_count = ? WHERE id = ?`, [questionCount, quizId]);
        await incrementQuizContentVersions([quizId], connection);
        await invalidateQuizApproval(quizId, connection);
        await connection.commit();
        return { changed: true };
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
};
