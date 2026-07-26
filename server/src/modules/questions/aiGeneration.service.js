const db = require('../../infrastructure/database/pool');

// Ghi log lượt sinh câu hỏi AI — move nguyên văn từ teacherController (ARCH-021).

async function logAIQuestionGeneration(payload = {}) {
    try {
        const [result] = await db.query(
            `INSERT INTO ai_question_generations
             (teacher_id, category_id, topic, difficulty, question_count, provider, model, input_length, generated_count, status, error_message)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                payload.teacherId,
                payload.categoryId || null,
                payload.topic || null,
                payload.difficulty || null,
                payload.questionCount || 0,
                payload.provider || null,
                payload.model || null,
                payload.inputLength || 0,
                payload.generatedCount || 0,
                payload.status || 'success',
                payload.errorMessage ? String(payload.errorMessage).slice(0, 1000) : null,
            ]
        );
        return result.insertId;
    } catch (error) {
        if (error.code !== 'ER_NO_SUCH_TABLE') {
            console.warn('AI question generation log skipped:', error.message);
        }
        return null;
    }
}

module.exports = {
    logAIQuestionGeneration,
};
