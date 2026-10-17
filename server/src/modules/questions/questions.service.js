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

async function validateQuestionCloIntegrity(teacherId, courseId, cloList, connection = db) {
    if (courseId) {
        const [courseRows] = await connection.query(
            `SELECT id FROM courses WHERE id = ? AND created_by = ?`,
            [courseId, teacherId]
        );
        if (!courseRows.length) {
            const err = new Error('Không tìm thấy học phần hoặc bạn không có quyền sở hữu học phần này.');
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
    { limit, offset }
) {
    const conds = ['q.created_by = ?'];
    const vals = [teacherId];

    if (status && status !== 'all') { conds.push('q.status = ?'); vals.push(status); }
    if (search.trim()) { const kw = `%${search.trim()}%`; conds.push('q.content LIKE ?'); vals.push(kw); }
    if (category && category !== 'all') { conds.push('q.category_id = ?'); vals.push(category); }
    if (difficulty && difficulty !== 'all') { conds.push('q.difficulty = ?'); vals.push(difficulty); }
    if (course_id && course_id !== 'all') {
        if (course_id === 'unassigned') {
            conds.push('q.course_id IS NULL');
        } else {
            conds.push('q.course_id = ?');
            vals.push(Number(course_id));
        }
    }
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
                         q.status, q.created_at, q.course_id, q.bloom_level,
                         cr.code AS "courseCode", cr.name AS "courseName",
                         (SELECT COUNT(*) FROM question_options WHERE question_id = q.id) AS optionCount,
                         (SELECT COUNT(*) FROM question_options WHERE question_id = q.id AND is_correct = TRUE) AS correctCount,
                         (SELECT COUNT(*)
                          FROM quiz_questions qq
                          JOIN quizzes quiz ON quiz.id = qq.quiz_id
                          WHERE qq.question_id = q.id
                            AND quiz.status = 'published') AS publishedQuizCount
                  FROM questions q
                  JOIN quiz_categories c ON c.id = q.category_id
                  LEFT JOIN courses cr ON cr.id = q.course_id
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
        });
    }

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
    const [qRows] = await db.query(
        `SELECT q.*, c.name AS categoryName, cr.code AS "courseCode", cr.name AS "courseName"
         FROM questions q
         JOIN quiz_categories c ON c.id = q.category_id
         LEFT JOIN courses cr ON cr.id = q.course_id
         WHERE q.id = ? AND q.created_by = ?`,
        [questionId, teacherId]
    );
    if (!qRows.length) return null;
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
        ...qRows[0],
        options,
        clos: cloRows.map((r) => ({
            clo_id: r.clo_id,
            code: r.code,
            description: r.description,
            weight: Number(r.weight),
            bloom_level: r.bloom_level,
        })),
        clo_id: cloRows[0]?.clo_id || null,
    };
}

async function createQuestion(teacherId, {
    content, category_id, topic, difficulty, question_type, explanation, options,
    course_id = null, bloom_level = null, clo_id = null, clos = null, weight = 100,
}) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        await subscriptionPolicy.assertCanCreateQuestion(teacherId, 1, { connection });

        const normalizedCourseId = course_id ? Number(course_id) : null;
        const normalizedBloomLevel = bloom_level || null;
        const cloList = normalizeClosPayload({ clo_id, clos, weight });

        await validateQuestionCloIntegrity(teacherId, normalizedCourseId, cloList, connection);

        const [result] = await connection.query(
            `INSERT INTO questions
                (content, category_id, topic, difficulty, question_type, explanation, created_by, course_id, bloom_level)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                content.trim(),
                category_id,
                topic?.trim() || null,
                difficulty || 'medium',
                question_type || 'single_choice',
                explanation?.trim() || null,
                teacherId,
                normalizedCourseId,
                normalizedBloomLevel,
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
        await subscriptionPolicy.assertCanCreateQuestion(teacherId, questions.length, { connection });

        const normalizedCourseId = courseId ? Number(courseId) : null;
        if (normalizedCourseId) {
            const [courseRows] = await connection.query(
                `SELECT id FROM courses WHERE id = ? AND created_by = ?`,
                [normalizedCourseId, teacherId]
            );
            if (!courseRows.length) {
                const err = new Error('Không tìm thấy học phần hoặc bạn không có quyền sử dụng học phần này.');
                err.statusCode = 404;
                throw err;
            }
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
            const bloomLevel = question.bloomLevel || question.bloom_level || null;

            const [result] = await connection.query(
                `INSERT INTO questions (content, category_id, topic, difficulty, question_type, explanation, created_by, course_id, bloom_level)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    finalContent,
                    categoryId,
                    compactText(topic || question.topic || ''),
                    question.difficulty || 'medium',
                    questionType,
                    question.explanation || null,
                    teacherId,
                    qCourseId,
                    bloomLevel,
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

async function findOwnQuestion(teacherId, questionId, connection = db) {
    const [existing] = await connection.query(`SELECT id FROM questions WHERE id = ? AND created_by = ?`, [questionId, teacherId]);
    return existing.length > 0;
}

async function updateQuestion(teacherId, questionId, {
    content, category_id, topic, difficulty, question_type, explanation, options,
    course_id, bloom_level, clo_id, clos, weight,
}) {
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

        let updateCourseBloom = false;
        let normalizedCourseId = null;
        let normalizedBloomLevel = null;
        let cloList = [];

        if (course_id !== undefined || bloom_level !== undefined || clo_id !== undefined || clos !== undefined) {
            updateCourseBloom = true;
            normalizedCourseId = course_id ? Number(course_id) : null;
            normalizedBloomLevel = bloom_level || null;
            cloList = normalizeClosPayload({ clo_id, clos, weight });
            await validateQuestionCloIntegrity(teacherId, normalizedCourseId, cloList, connection);
        }

        if (updateCourseBloom) {
            await connection.query(
                `UPDATE questions
                 SET content = ?, category_id = ?, topic = ?, difficulty = ?, question_type = ?, explanation = ?,
                     course_id = ?, bloom_level = ?
                 WHERE id = ?`,
                [
                    content?.trim(),
                    category_id,
                    topic?.trim() || null,
                    difficulty || 'medium',
                    question_type || 'single_choice',
                    explanation?.trim() || null,
                    normalizedCourseId,
                    normalizedBloomLevel,
                    questionId,
                ]
            );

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
        } else {
            await connection.query(
                `UPDATE questions
                 SET content = ?, category_id = ?, topic = ?, difficulty = ?, question_type = ?, explanation = ?
                 WHERE id = ?`,
                [content?.trim(), category_id, topic?.trim() || null, difficulty || 'medium', question_type || 'single_choice', explanation?.trim() || null, questionId]
            );
        }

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

        const ownsQuestions = await ensureTeacherQuestions(teacherId, question_ids, connection);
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
                 WHERE id IN (?) AND created_by = ?`,
                [normalizedCourseId, bloom_level, question_ids, teacherId]
            );
        } else {
            await connection.query(
                `UPDATE questions
                 SET course_id = ?
                 WHERE id IN (?) AND created_by = ?`,
                [normalizedCourseId, question_ids, teacherId]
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
            await invalidateQuestionApprovals(qId, teacherId, connection);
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
    bulkAssignClo,
    validateQuestionCloIntegrity,
    normalizeClosPayload,
    findOwnQuestion,
    updateQuestion,
    deleteQuestion,
};
