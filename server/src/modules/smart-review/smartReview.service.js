const db = require('../../infrastructure/database/pool');

function normalizeText(value) {
    return String(value || '')
        .normalize('NFC')
        .replace(/[\s\u00A0\u200B-\u200D\uFEFF]+/g, ' ')
        .trim()
        .replace(/^['"`“”‘’]+|['"`“”‘’]+$/g, '')
        .trim()
        .toLocaleLowerCase('vi');
}

function normalizeIds(values) {
    return [...new Set((Array.isArray(values) ? values : [])
        .map(Number)
        .filter((value) => Number.isInteger(value) && value > 0))];
}

function evaluateQuestion(questionType, options, answer = {}) {
    const answeredIds = normalizeIds(
        answer.selectedOptionIds?.length
            ? answer.selectedOptionIds
            : [answer.selectedOptionId]
    );
    const correctIds = options.filter((option) => option.is_correct).map((option) => Number(option.id));
    if (questionType === 'fill_blank') {
        const text = normalizeText(answer.textAnswer);
        return {
            answered: !!text,
            correct: !!text && options.some((option) => {
                if (!option.is_correct) return false;
                const rawOption = String(option.option_text || '');
                if (normalizeText(rawOption) === text) return true;
                // Hỗ trợ đáp án điền khuyết khai báo nhiều phương án đồng nghĩa ngăn cách bởi "|" hoặc ";"
                if (rawOption.includes('|') || rawOption.includes(';')) {
                    return rawOption
                        .split(/[|;]/)
                        .map((part) => normalizeText(part))
                        .filter(Boolean)
                        .includes(text);
                }
                return false;
            }),
        };
    }
    const answered = answeredIds.length > 0;
    const correct = questionType === 'multiple_choice'
        ? answered
            && answeredIds.length === correctIds.length
            && answeredIds.every((id) => correctIds.includes(id))
        : answered && correctIds.includes(answeredIds[0]);
    return { answered, correct };
}

async function recordAttemptOutcomes(connection, userId, outcomes) {
    for (const outcome of outcomes) {
        if (!outcome.answered) continue;
        if (!outcome.correct) {
            await connection.query(
                `INSERT INTO smart_review_cards
                    (user_id, original_question_id, repetitions, interval_days,
                     ease_factor, due_at, last_answer_correct, last_reviewed_at)
                 VALUES (?, ?, 0, 1, 2.50, NOW(), FALSE, NOW())
                 ON CONFLICT (user_id, original_question_id) DO UPDATE SET
                    repetitions = 0,
                    interval_days = 1,
                    ease_factor = GREATEST(1.30, smart_review_cards.ease_factor - 0.20),
                    due_at = NOW(),
                    last_answer_correct = FALSE,
                    last_reviewed_at = NOW()`,
                [userId, outcome.originalQuestionId]
            );
        } else {
            await connection.query(
                `UPDATE smart_review_cards
                 SET repetitions = repetitions + 1,
                     interval_days = CASE
                         WHEN repetitions = 0 THEN 1
                         WHEN repetitions = 1 THEN 6
                         ELSE LEAST(365, ROUND(interval_days * ease_factor))
                     END,
                     ease_factor = LEAST(3.00, ease_factor + 0.10),
                     due_at = NOW() + ((CASE
                         WHEN repetitions = 0 THEN 1
                         WHEN repetitions = 1 THEN 6
                         ELSE LEAST(365, ROUND(interval_days * ease_factor))
                     END) * INTERVAL '1 day'),
                     last_answer_correct = TRUE,
                     last_reviewed_at = NOW()
                 WHERE user_id = ? AND original_question_id = ?`,
                [userId, outcome.originalQuestionId]
            );
        }
    }
}

async function listDueCards(userId, limit = 20) {
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
    const [cards] = await db.query(
        `SELECT src.id, src.original_question_id AS questionId,
                src.repetitions, src.interval_days AS intervalDays,
                src.ease_factor AS easeFactor, src.due_at AS dueAt,
                q.content, q.question_type AS questionType,
                q.difficulty, q.topic, q.bloom_level AS bloomLevel,
                co.code AS courseCode, co.name AS courseName,
                cat.name AS categoryName
         FROM smart_review_cards src
         JOIN questions q ON q.id = src.original_question_id
         LEFT JOIN courses co ON co.id = q.course_id
         LEFT JOIN quiz_categories cat ON cat.id = q.category_id
         WHERE src.user_id = ?
           AND src.due_at <= NOW()
           AND q.status = 'active'
         ORDER BY src.due_at ASC, src.id ASC
         LIMIT ?`,
        [userId, safeLimit]
    );
    if (!cards.length) return [];
    const questionIds = cards.map((card) => card.questionId);
    const [[options], [cloRows]] = await Promise.all([
        db.query(
            `SELECT qo.id, qo.question_id AS questionId, qo.option_text
             FROM question_options qo
             WHERE qo.question_id IN (?)
             ORDER BY qo.question_id ASC, qo.sort_order ASC, qo.id ASC`,
            [questionIds]
        ),
        db.query(
            `SELECT qc.question_id AS questionId, cclo.code AS cloCode, cclo.description AS cloTitle
             FROM question_clos qc
             JOIN course_clos cclo ON cclo.id = qc.clo_id
             WHERE qc.question_id IN (?)
             ORDER BY cclo.code ASC`,
            [questionIds]
        ),
    ]);
    const optionsByQuestion = new Map();
    options.forEach((option) => {
        const questionId = Number(option.questionId);
        if (!optionsByQuestion.has(questionId)) optionsByQuestion.set(questionId, []);
        optionsByQuestion.get(questionId).push({
            id: Number(option.id),
            optionText: option.option_text,
        });
    });
    const closByQuestion = new Map();
    cloRows.forEach((row) => {
        const questionId = Number(row.questionId);
        if (!closByQuestion.has(questionId)) closByQuestion.set(questionId, []);
        closByQuestion.get(questionId).push({
            code: row.cloCode,
            title: row.cloTitle || '',
        });
    });
    return cards.map((card) => {
        const questionClos = closByQuestion.get(Number(card.questionId)) || [];
        return {
            ...card,
            id: Number(card.id),
            questionId: Number(card.questionId),
            courseCode: card.courseCode || null,
            courseName: card.courseName || null,
            categoryName: card.categoryName || null,
            bloomLevel: card.bloomLevel || null,
            clos: questionClos,
            cloCodes: questionClos.map((item) => item.code),
            options: optionsByQuestion.get(Number(card.questionId)) || [],
        };
    });
}

async function answerCard(userId, cardId, answer) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT src.id, src.original_question_id, q.question_type, q.explanation
             FROM smart_review_cards src
             JOIN questions q ON q.id = src.original_question_id
             WHERE src.id = ? AND src.user_id = ?
             LIMIT 1
             FOR UPDATE`,
            [cardId, userId]
        );
        const card = rows[0];
        if (!card) {
            await connection.rollback();
            return null;
        }
        const [options] = await connection.query(
            `SELECT id, option_text, is_correct
             FROM question_options
             WHERE question_id = ?
             ORDER BY sort_order ASC, id ASC`,
            [card.original_question_id]
        );
        const evaluation = evaluateQuestion(card.question_type, options, answer);
        if (!evaluation.answered) {
            const error = new Error('Vui lòng nhập câu trả lời.');
            error.statusCode = 400;
            throw error;
        }
        if (evaluation.correct) {
            await connection.query(
                `UPDATE smart_review_cards
                 SET repetitions = repetitions + 1,
                     interval_days = CASE
                         WHEN repetitions = 0 THEN 1
                         WHEN repetitions = 1 THEN 6
                         ELSE LEAST(365, ROUND(interval_days * ease_factor))
                     END,
                     ease_factor = LEAST(3.00, ease_factor + 0.10),
                     due_at = NOW() + ((CASE
                         WHEN repetitions = 0 THEN 1
                         WHEN repetitions = 1 THEN 6
                         ELSE LEAST(365, ROUND(interval_days * ease_factor))
                     END) * INTERVAL '1 day'),
                     last_answer_correct = TRUE,
                     last_reviewed_at = NOW()
                 WHERE id = ?`,
                [cardId]
            );
        } else {
            await connection.query(
                `UPDATE smart_review_cards
                 SET repetitions = 0,
                     interval_days = 1,
                     ease_factor = GREATEST(1.30, ease_factor - 0.20),
                     due_at = NOW() + INTERVAL '1 day',
                     last_answer_correct = FALSE,
                     last_reviewed_at = NOW()
                 WHERE id = ?`,
                [cardId]
            );
        }
        await connection.commit();
        return {
            correct: evaluation.correct,
            correctOptionIds: options.filter((option) => option.is_correct).map((option) => Number(option.id)),
            acceptedAnswers: card.question_type === 'fill_blank'
                ? options.filter((option) => option.is_correct).map((option) => option.option_text)
                : [],
            explanation: card.explanation || null,
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    answerCard,
    evaluateQuestion,
    listDueCards,
    normalizeIds,
    recordAttemptOutcomes,
};
