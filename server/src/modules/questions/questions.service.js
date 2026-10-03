const db = require('../../infrastructure/database/pool');
const subscriptionPolicy = require('../subscriptions/policy');
const aiQuestionService = require('../../infrastructure/ai/aiQuestionService');
const { validateGeneratedQuestions } = require('../../infrastructure/ai/aiQuestionValidator');
const { invalidateQuestionApprovals } = require('../community/approval.service');
const {
    getQuestionQuizIds,
    incrementQuizContentVersions,
} = require('../quizzes/versioning.service');

/**
 * Questions module service — business rule + SQL chuyển nguyên văn từ
 * teacherController (ARCH-014). Transaction giữ nguyên hand-rolled như bản gốc
 * (bề mặt question CRUD chưa có integration test — theo quy tắc adopt
 * withTransaction của ADR-0001, chỉ chuyển sang helper khi có test phủ).
 */

function compactText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

async function ensureTeacherQuestions(teacherId, questionIds = [], connection = db) {
    if (!questionIds.length) return true;
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM questions
         WHERE created_by = ?
           AND status = 'active'
           AND id IN (?)`,
        [teacherId, questionIds]
    );

    return Number(rows[0]?.total || 0) === questionIds.length;
}

async function listQuestions(teacherId, { search = '', category = 'all', difficulty = 'all', status = 'active' }, { limit, offset }) {
    const conds = ['q.created_by = ?'];
    const vals = [teacherId];

    if (status && status !== 'all') { conds.push('q.status = ?'); vals.push(status); }
    if (search.trim()) { const kw = `%${search.trim()}%`; conds.push('q.content LIKE ?'); vals.push(kw); }
    if (category && category !== 'all') { conds.push('q.category_id = ?'); vals.push(category); }
    if (difficulty && difficulty !== 'all') { conds.push('q.difficulty = ?'); vals.push(difficulty); }

    const where = conds.join(' AND ');
    const [[countRows], [statsRows], [rows]] = await Promise.all([
        db.query(`SELECT COUNT(*) AS total FROM questions q WHERE ${where}`, vals),
        db.query(
            `SELECT
                COUNT(DISTINCT q.category_id) AS categoryCount,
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
                    SUM(CASE WHEN is_correct = TRUE THEN 1 ELSE 0 END) AS correctCount
                FROM question_options
                GROUP BY question_id
             ) optionStats ON optionStats.question_id = q.id
             WHERE ${where}`,
            vals
        ),
        db.query(`SELECT q.id, q.content, q.category_id, c.name AS categoryName,
                         c.color AS categoryColor, q.topic, q.difficulty, q.question_type, q.explanation,
                         q.status, q.created_at,
                         (SELECT COUNT(*) FROM question_options WHERE question_id = q.id) AS optionCount,
                         (SELECT COUNT(*) FROM question_options WHERE question_id = q.id AND is_correct = TRUE) AS correctCount,
                         (SELECT COUNT(*)
                          FROM quiz_questions qq
                          JOIN quizzes quiz ON quiz.id = qq.quiz_id
                          WHERE qq.question_id = q.id
                            AND quiz.status = 'published') AS publishedQuizCount
                  FROM questions q
                  JOIN quiz_categories c ON c.id = q.category_id
                  WHERE ${where}
                  ORDER BY q.created_at DESC
                  LIMIT ? OFFSET ?`, [...vals, limit, offset]),
    ]);

    const total = Number(countRows[0]?.total || 0);
    const statsRow = statsRows[0] || {};
    return {
        rows,
        total,
        stats: {
            categoryCount: Number(statsRow.categoryCount || 0),
            needsCompletion: Number(statsRow.needsCompletion || 0),
        },
    };
}

async function getQuestionWithOptions(teacherId, questionId) {
    const [qRows] = await db.query(`SELECT q.*, c.name AS categoryName FROM questions q JOIN quiz_categories c ON c.id = q.category_id WHERE q.id = ? AND q.created_by = ?`, [questionId, teacherId]);
    if (!qRows.length) return null;
    const [options] = await db.query(`SELECT id, option_text, is_correct, sort_order FROM question_options WHERE question_id = ? ORDER BY sort_order ASC`, [questionId]);
    return { ...qRows[0], options };
}

async function createQuestion(teacherId, { content, category_id, topic, difficulty, question_type, explanation, options }) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        await subscriptionPolicy.assertCanCreateQuestion(teacherId, 1, { connection });
        const [result] = await connection.query(
            `INSERT INTO questions
                (content, category_id, topic, difficulty, question_type, explanation, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                content.trim(),
                category_id,
                topic?.trim() || null,
                difficulty || 'medium',
                question_type || 'single_choice',
                explanation?.trim() || null,
                teacherId,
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
                    options[i].is_correct ? 1 : 0,
                    i + 1,
                ]
            );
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

async function bulkCreateQuestions(teacherId, categoryId, rawQuestions, topic) {
    const maxCount = aiQuestionService.getMaxQuestionCount();
    const questions = validateGeneratedQuestions(rawQuestions || [], maxCount, { maxCount });

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        await subscriptionPolicy.assertCanCreateQuestion(teacherId, questions.length, { connection });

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

            const [result] = await connection.query(
                `INSERT INTO questions (content, category_id, topic, difficulty, question_type, explanation, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    finalContent,
                    categoryId,
                    compactText(topic || question.topic || ''),
                    question.difficulty || 'medium',
                    questionType,
                    question.explanation || null,
                    teacherId,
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
                        question.options[i].isCorrect ? 1 : 0,
                        i + 1,
                    ]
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

async function findOwnQuestion(teacherId, questionId, connection = db) {
    const [existing] = await connection.query(`SELECT id FROM questions WHERE id = ? AND created_by = ?`, [questionId, teacherId]);
    return existing.length > 0;
}

async function updateQuestion(teacherId, questionId, { content, category_id, topic, difficulty, question_type, explanation, options }) {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const affectedQuizIds = await getQuestionQuizIds(
            questionId,
            teacherId,
            connection,
            { lock: true }
        );
        await connection.query(`UPDATE questions SET content = ?, category_id = ?, topic = ?, difficulty = ?, question_type = ?, explanation = ? WHERE id = ?`, [content?.trim(), category_id, topic?.trim() || null, difficulty || 'medium', question_type || 'single_choice', explanation?.trim() || null, questionId]);

        if (options && options.length >= 1) {
            await connection.query(`DELETE FROM question_options WHERE question_id = ?`, [questionId]);
            for (let i = 0; i < options.length; i++) {
                await connection.query(`INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?)`, [questionId, options[i].option_text, options[i].is_correct ? 1 : 0, i + 1]);
            }
        }
        await incrementQuizContentVersions(affectedQuizIds, connection);
        await invalidateQuestionApprovals(questionId, teacherId, connection);
        await connection.commit();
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
        const affectedQuizIds = await getQuestionQuizIds(
            questionId,
            teacherId,
            connection,
            { lock: true }
        );
        await connection.query(`UPDATE questions SET status = 'inactive' WHERE id = ?`, [questionId]);
        await incrementQuizContentVersions(affectedQuizIds, connection);
        await invalidateQuestionApprovals(questionId, teacherId, connection);
        await connection.commit();
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

module.exports = {
    ensureTeacherQuestions,
    listQuestions,
    getQuestionWithOptions,
    createQuestion,
    bulkCreateQuestions,
    findOwnQuestion,
    updateQuestion,
    deleteQuestion,
};
