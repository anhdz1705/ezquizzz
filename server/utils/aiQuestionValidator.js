const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function compactText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

function normalizeQuestionText(question) {
    return compactText(question.questionText || question.content || question.text || '');
}

function normalizeOption(option) {
    return {
        optionText: compactText(option.optionText || option.option_text || option.text || ''),
        isCorrect: Boolean(option.isCorrect ?? option.is_correct ?? option.correct),
    };
}

function dedupeKey(value) {
    return compactText(value).toLowerCase();
}

function toDraftQuestion(question) {
    const questionText = normalizeQuestionText(question);
    const difficulty = VALID_DIFFICULTIES.has(question.difficulty) ? question.difficulty : 'medium';
    const options = Array.isArray(question.options) ? question.options.map(normalizeOption) : [];

    return {
        tempId: question.tempId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        questionText,
        content: questionText,
        difficulty,
        explanation: compactText(question.explanation || ''),
        options: options.map((option) => ({
            optionText: option.optionText,
            option_text: option.optionText,
            isCorrect: option.isCorrect,
            is_correct: option.isCorrect,
        })),
    };
}

function validateGeneratedQuestions(questions, requestedCount = 10, options = {}) {
    const maxCount = Math.max(1, Number(options.maxCount || requestedCount || 10));
    const safeRequestedCount = Math.max(1, Math.min(Number(requestedCount) || maxCount, maxCount));

    if (!Array.isArray(questions)) {
        const error = new Error('AI trả về dữ liệu chưa đúng định dạng. Vui lòng thử lại với nội dung rõ ràng hơn.');
        error.statusCode = 422;
        throw error;
    }

    const seen = new Set();
    const validQuestions = [];
    const errors = [];

    for (const rawQuestion of questions) {
        if (validQuestions.length >= safeRequestedCount) break;
        const question = toDraftQuestion(rawQuestion || {});
        const key = dedupeKey(question.questionText);

        if (!question.questionText) {
            errors.push('Một câu hỏi thiếu nội dung.');
            continue;
        }
        if (question.questionText.length > 1200) {
            errors.push('Một câu hỏi vượt quá độ dài cho phép.');
            continue;
        }
        if (seen.has(key)) {
            continue;
        }
        if (!VALID_DIFFICULTIES.has(question.difficulty)) {
            errors.push('Một câu hỏi có độ khó không hợp lệ.');
            continue;
        }
        if (question.options.length !== 4) {
            errors.push('Mỗi câu hỏi phải có đúng 4 lựa chọn.');
            continue;
        }
        if (question.options.some((option) => !option.optionText || option.optionText.length > 1000)) {
            errors.push('Một lựa chọn bị trống hoặc quá dài.');
            continue;
        }
        if (question.options.filter((option) => option.isCorrect).length !== 1) {
            errors.push('Mỗi câu hỏi phải có đúng 1 đáp án đúng.');
            continue;
        }

        seen.add(key);
        validQuestions.push(question);
    }

    if (!validQuestions.length) {
        const error = new Error(errors[0] || 'AI trả về dữ liệu chưa đúng định dạng. Vui lòng thử lại với nội dung rõ ràng hơn.');
        error.statusCode = 422;
        error.details = errors;
        throw error;
    }

    return validQuestions;
}

module.exports = {
    validateGeneratedQuestions,
    compactText,
};
