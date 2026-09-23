const db = require('../../infrastructure/database/pool');

function normalizeText(value) {
    return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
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
            correct: !!text && options.some((option) => (
                option.is_correct && normalizeText(option.option_text) === text
            )),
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
                 ON DUPLICATE KEY UPDATE
                    repetitions = 0,
                    interval_days = 1,
                    ease_factor = GREATEST(1.30, ease_factor - 0.20),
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
                     due_at = DATE_ADD(
                         NOW(),
                         INTERVAL CASE
                             WHEN repetitions = 0 THEN 1
                             WHEN repetitions = 1 THEN 6
                             ELSE LEAST(365, ROUND(interval_days * ease_factor))
                         END DAY
                     ),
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
                q.difficulty, q.topic
         FROM smart_review_cards src
         JOIN questions q ON q.id = src.original_question_id
         WHERE src.user_id = ?
           AND src.due_at <= NOW()
           AND q.status = 'active'
         ORDER BY src.due_at ASC, src.id ASC
         LIMIT ?`,
        [userId, safeLimit]
    );
    if (!cards.length) return [];
    const [options] = await db.query(
        `SELECT qo.id, qo.question_id AS questionId, qo.option_text
         FROM question_options qo
         WHERE qo.question_id IN (?)
         ORDER BY qo.question_id ASC, qo.sort_order ASC, qo.id ASC`,
        [cards.map((card) => card.questionId)]
    );
    const optionsByQuestion = new Map();
    options.forEach((option) => {
        const questionId = Number(option.questionId);
        if (!optionsByQuestion.has(questionId)) optionsByQuestion.set(questionId, []);
        optionsByQuestion.get(questionId).push({
            id: Number(option.id),
            optionText: option.option_text,
        });
    });
    return cards.map((card) => ({
        ...card,
        id: Number(card.id),
        questionId: Number(card.questionId),
        options: optionsByQuestion.get(Number(card.questionId)) || [],
    }));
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
                     due_at = DATE_ADD(NOW(), INTERVAL CASE
                         WHEN repetitions = 0 THEN 1
                         WHEN repetitions = 1 THEN 6
                         ELSE LEAST(365, ROUND(interval_days * ease_factor))
                     END DAY),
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
                     due_at = DATE_ADD(NOW(), INTERVAL 1 DAY),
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
