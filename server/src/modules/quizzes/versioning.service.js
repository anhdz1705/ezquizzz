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

async function getQuestionQuizIds(questionId, _teacherId, connection = db, options = {}) {
    const targetQid = Number(questionId);
    const [directRows] = await connection.query(
        `SELECT q.id
         FROM quizzes q
         JOIN quiz_questions qq ON qq.quiz_id = q.id
         WHERE qq.question_id = ?
         ORDER BY q.id
         ${options.lock ? 'FOR UPDATE OF q' : ''}`,
        [targetQid]
    );
    const idSet = new Set(directRows.map((row) => Number(row.id)));

    // Kiểm tra thêm các đề thi sử dụng bộ mã đề cố định (exam_sets_json) chứa câu hỏi này
    // Dùng pool đọc riêng để tránh làm hỏng transaction nếu schema test chưa có cột exam_sets_json.
    try {
        const [setRows] = await db.query(
            `SELECT id, exam_sets_json
             FROM quizzes
             WHERE exam_sets_json IS NOT NULL
             ORDER BY id`
        );
        for (const row of setRows) {
            if (idSet.has(Number(row.id))) continue;
            let sets = row.exam_sets_json;
            if (typeof sets === 'string') {
                try { sets = JSON.parse(sets); } catch { sets = []; }
            }
            if (!Array.isArray(sets)) continue;
            const containsQuestion = sets.some((s) => (
                Array.isArray(s?.questions)
                && s.questions.some((item) => Number(item?.question_id || item?.id) === targetQid)
            ));
            if (containsQuestion) idSet.add(Number(row.id));
        }
    } catch {
        // Bỏ qua nếu bảng quizzes trong môi trường test cũ chưa có cột exam_sets_json
    }

    return Array.from(idSet).sort((a, b) => a - b);
}

module.exports = {
    incrementQuizContentVersions,
    incrementQuestionQuizVersions,
    getQuestionQuizIds,
};
