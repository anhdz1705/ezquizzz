const db = require('../../infrastructure/database/pool');

function normalizeQuizIds(quizIds = []) {
    return [...new Set(
        quizIds
            .map((value) => Number(value))
            .filter((value) => Number.isInteger(value) && value > 0)
    )];
}

async function incrementQuizContentVersions(quizIds, connection = db) {
    const normalizedIds = normalizeQuizIds(quizIds);
    if (!normalizedIds.length) return 0;

    const [result] = await connection.query(
        `UPDATE quizzes
         SET content_version = GREATEST(COALESCE(content_version, 1), 1) + 1
         WHERE id IN (?)`,
        [normalizedIds]
    );
    return result.affectedRows;
}

async function incrementQuestionQuizVersions(questionId, teacherId, connection = db) {
    const quizIds = await getQuestionQuizIds(questionId, teacherId, connection);
    return incrementQuizContentVersions(quizIds, connection);
}

async function getQuestionQuizIds(questionId, teacherId, connection = db, options = {}) {
    const [rows] = await connection.query(
        `SELECT q.id
         FROM quizzes q
         JOIN quiz_questions qq ON qq.quiz_id = q.id
         WHERE qq.question_id = ?
           AND q.created_by = ?
         ORDER BY q.id
         ${options.lock ? 'FOR UPDATE' : ''}`,
        [questionId, teacherId]
    );
    return rows.map((row) => row.id);
}

module.exports = {
    incrementQuizContentVersions,
    incrementQuestionQuizVersions,
    getQuestionQuizIds,
};
