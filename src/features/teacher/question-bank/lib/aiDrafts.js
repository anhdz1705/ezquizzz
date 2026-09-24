export const AI_CONTENT_LIMIT = 250000;
export const AI_QUESTION_MAX = 10;

export function cleanAIText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

export function normalizeAIDraft(question = {}, index = 0, fallbackDifficulty = 'medium') {
    const sourceOptions = Array.isArray(question.options) ? question.options.slice(0, 4) : [];
    while (sourceOptions.length < 4) {
        sourceOptions.push({ optionText: '' });
    }

    const firstCorrect = sourceOptions.findIndex((option) => Boolean(option.isCorrect ?? option.is_correct ?? option.correct));
    const correctIndex = firstCorrect >= 0 ? firstCorrect : 0;

    const safeFallback = ['easy', 'medium', 'hard'].includes(fallbackDifficulty) ? fallbackDifficulty : 'medium';
    const safeDifficulty = ['easy', 'medium', 'hard'].includes(question.difficulty) ? question.difficulty : safeFallback;

    const similarity = question.similarity ? {
        status: question.similarity.status || 'new',
        score: typeof question.similarity.score === 'number' ? question.similarity.score : 0,
        matchedQuestionId: question.similarity.matchedQuestionId ?? null,
        matchedContent: question.similarity.matchedContent ?? null,
        matchSource: question.similarity.matchSource ?? null,
    } : null;

    // Câu hỏi trùng lặp cao (status === 'duplicate') mặc định bỏ chọn để tránh trùng trong ngân hàng
    const isDuplicate = similarity?.status === 'duplicate';
    const defaultSelected = isDuplicate ? false : (question.selected ?? true);

    return {
        tempId: question.tempId || `ai-${Date.now()}-${index}`,
        selected: defaultSelected,
        questionText: question.questionText || question.content || '',
        difficulty: safeDifficulty,
        explanation: question.explanation || '',
        similarity,
        options: sourceOptions.map((option, optionIndex) => ({
            optionText: option.optionText || option.option_text || option.text || '',
            isCorrect: optionIndex === correctIndex,
        })),
    };
}

export function validateAIDraft(draft) {
    if (!cleanAIText(draft.questionText)) return 'Câu hỏi chưa có nội dung.';
    if (!['easy', 'medium', 'hard'].includes(draft.difficulty)) return 'Độ khó không hợp lệ.';
    if (!Array.isArray(draft.options) || draft.options.length !== 4) return 'Mỗi câu cần đúng 4 lựa chọn.';
    if (draft.options.some((option) => !cleanAIText(option.optionText))) return 'Không được để trống lựa chọn.';
    if (draft.options.filter((option) => option.isCorrect).length !== 1) return 'Cần chọn đúng 1 đáp án đúng.';
    return '';
}
