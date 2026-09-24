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

/**
 * Chuẩn hóa viết hoa chữ cái đầu tiên của câu sau khi cắt bỏ tiền tố.
 * @param {string} text
 * @returns {string}
 */
function capitalizeFirstChar(text = '') {
    if (!text || typeof text !== 'string') return '';
    const trimmed = text.trim();
    if (!trimmed) return '';
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Loại bỏ các mẫu tham chiếu meta-tài liệu máy móc khỏi thân câu hỏi:
 * - "Theo Lênin và tài liệu, con đường..." -> "Theo Lênin, con đường..."
 * - "Theo tài liệu, quy luật..." -> "Quy luật..."
 * - "được nêu trong tài liệu" -> ""
 * - "được trích dẫn trong bài giảng" -> ""
 * - "Giáo trình trong tài liệu tiếp tục..." -> "Tiếp tục..."
 *
 * @param {string} text - Thân câu hỏi (questionText)
 * @returns {string} Câu hỏi đã được làm sạch tự nhiên, chuẩn văn phong học thuật
 */
function sanitizeAcademicQuestion(text = '') {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text;

    // 1. "Theo/Dựa vào [Nhà khoa học/Học thuyết] và tài liệu[,:]" -> "Theo $2, "
    cleaned = cleaned.replace(
        /(Theo|Dựa vào)\s+([^,;:\n]+?)\s+và\s+(?:tài liệu|giáo trình|bài giảng|đoạn trích)(?:,\s*|:\s*|\s+)/gi,
        '$1 $2, '
    );

    // 2. Tiền tố đầu câu: "Theo tài liệu (này/trên/được cung cấp)[,:]", "Theo giáo trình[,:]", "Theo bài giảng[,:]"
    cleaned = cleaned.replace(
        /^(?:Theo|Dựa vào|Căn cứ vào)\s+(?:nội dung\s+)?(?:tài liệu(?: này| trên| được cung cấp)?|giáo trình|bài giảng|đoạn trích(?: trên)?)(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 3. Tiền tố đầu câu: "Được nêu trong tài liệu[,:]", "Được trích dẫn trong bài giảng[,:]"
    cleaned = cleaned.replace(
        /^(?:Được\s+)?(?:nêu|ghi|đề cập|trích dẫn|viết)\s+trong\s+(?:tài liệu|giáo trình|bài giảng)(?:\s+(?:này|trên|tiếp))?(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 4. Các cụm chêm ở giữa hoặc cuối câu:
    // "được nêu trong tài liệu", "được trích dẫn trong bài giảng", "trong tài liệu tiếp", "theo tài liệu"
    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:được\s+)?(?:nêu|ghi|đề cập|trích dẫn|viết)\s+trong\s+(?:tài liệu|giáo trình|bài giảng)(?:\s+(?:này|trên|tiếp))?/gi,
        ''
    );

    // 5. Cụm "giáo trình trong tài liệu tiếp" hoặc "trong tài liệu tiếp tục"
    cleaned = cleaned.replace(
        /\s*(?:giáo trình\s+)?trong\s+tài liệu\s+(?:tiếp\s*tục|tiếp|trên|này)\s*/gi,
        ' '
    );

    // 6. Cụm thừa "và tài liệu" còn sót lại sau tác giả
    cleaned = cleaned.replace(/\s+và\s+tài liệu\b/gi, '');

    // 7. Làm sạch khoảng trắng thừa và chuẩn hóa viết hoa
    cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
    cleaned = capitalizeFirstChar(cleaned);

    return cleaned;
}

/**
 * Loại bỏ các mẫu tham chiếu meta-tài liệu máy móc khỏi lời giải thích:
 * - "Tài liệu nêu rõ giáo trình..." -> "Giáo trình..."
 * - "Tài liệu nêu rõ: Quy luật..." -> "Quy luật..."
 * - "Theo tài liệu, ..." -> ""
 *
 * @param {string} text - Lời giải thích (explanation)
 * @returns {string} Lời giải thích tự nhiên, khách quan
 */
function sanitizeAcademicExplanation(text = '') {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text;

    // 1. Mở đầu bằng: "Tài liệu nêu rõ (giáo trình)?", "Tài liệu cho biết", "Giáo trình chỉ rõ", v.v.
    cleaned = cleaned.replace(
        /^(?:Tài liệu|Giáo trình|Bài giảng|Đoạn trích)\s+(?:nêu rõ(?:\s+rằng)?|cho biết(?:\s+rằng)?|chỉ rõ(?:\s+rằng)?|khẳng định(?:\s+rằng)?|ghi rõ(?:\s+rằng)?|đề cập(?:\s+rằng)?)(?:\s+giáo trình)?(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 2. Mở đầu bằng "Theo tài liệu (này/trên)?", "Dựa vào tài liệu?"
    cleaned = cleaned.replace(
        /^(?:Theo|Dựa vào|Căn cứ vào)\s+(?:nội dung\s+)?(?:tài liệu(?: này| trên| được cung cấp)?|giáo trình|bài giảng|đoạn trích)(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 3. Mở đầu đơn giản bằng "Giáo trình:", "Tài liệu:"
    cleaned = cleaned.replace(/^(?:Tài liệu|Giáo trình|Bài giảng)\s*:\s*/i, '');

    // 4. Cụm "tài liệu nêu rõ giáo trình..." -> "Giáo trình..."
    cleaned = cleaned.replace(
        /^tài liệu\s+(?:nêu rõ|chỉ rõ)\s+(?:giáo trình\s*)?/i,
        ''
    );

    // 5. "được nêu trong tài liệu"
    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:được\s+)?(?:nêu|ghi|đề cập|trích dẫn)\s+trong\s+(?:tài liệu|giáo trình|bài giảng)(?:\s+(?:này|trên))?/gi,
        ''
    );

    cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
    cleaned = capitalizeFirstChar(cleaned);

    return cleaned;
}

function toDraftQuestion(question) {
    const rawQuestionText = normalizeQuestionText(question);
    const questionText = sanitizeAcademicQuestion(rawQuestionText);
    const difficulty = VALID_DIFFICULTIES.has(question.difficulty) ? question.difficulty : 'medium';
    const options = Array.isArray(question.options) ? question.options.map(normalizeOption) : [];
    const rawExplanation = compactText(question.explanation || '');
    const explanation = sanitizeAcademicExplanation(rawExplanation);

    return {
        tempId: question.tempId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        questionText,
        content: questionText,
        difficulty,
        explanation,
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
    sanitizeAcademicQuestion,
    sanitizeAcademicExplanation,
};
