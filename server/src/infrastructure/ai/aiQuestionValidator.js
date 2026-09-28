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
 * Kiểm tra xem chuỗi có phải là văn bản tiếng Anh hay không
 * @param {string} text 
 * @returns {boolean}
 */
function isEnglishText(text = '') {
    if (!text || typeof text !== 'string') return false;
    const trimmed = text.trim();
    if (!trimmed) return false;
    const vietnameseMarkers = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
    if (vietnameseMarkers.test(trimmed)) return false;
    const englishWords = /\b(the|and|is|are|was|were|that|this|with|for|from|which|what|where|when|who|why|how|not|have|has|had|will|can|could|should|would|true|false)\b/i;
    return englishWords.test(trimmed);
}

/**
 * Loại bỏ các mẫu tham chiếu meta-tài liệu máy móc khỏi thân câu hỏi (Tiếng Việt & Tiếng Anh):
 * - "Theo Lênin và tài liệu, con đường..." -> "Theo Lênin, con đường..."
 * - "According to the text, the..." -> "The..."
 * - "Based on the reading passage, what..." -> "What..."
 * - "The document states that..." -> "..."
 *
 * @param {string} text - Thân câu hỏi (questionText)
 * @returns {string} Câu hỏi đã được làm sạch tự nhiên, chuẩn văn phong học thuật
 */
function sanitizeAcademicQuestion(text = '') {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text;

    // ── TIẾNG VIỆT ──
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

    // 4. Các cụm chêm ở giữa hoặc cuối câu tiếng Việt:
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

    // ── TIẾNG ANH ──
    // 7. "According to [Author/Theorist] and the text/reading/passage" -> "According to $2, "
    cleaned = cleaned.replace(
        /(According to|Based on)\s+([^,;:\n]+?)\s+and\s+the\s+(?:reading\s+passage|reading\s+text|text|reading|passage|document|article|lecture|material)(?:,\s*|:\s*|\s+)/gi,
        '$1 $2, '
    );

    // 8. Tiền tố đầu câu tiếng Anh: "According to the text/reading/passage...", "Based on the reading...", "As stated in the document..."
    cleaned = cleaned.replace(
        /^(?:According to|Based on|As stated in|As mentioned in|As indicated in|As discussed in)\s+the\s+(?:reading\s+passage|reading\s+text|text|reading|passage|document|article|lecture|lesson|material)(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 9. "The passage/document/reading states that..."
    cleaned = cleaned.replace(
        /^(?:The\s+)?(?:reading\s+passage|reading\s+text|passage|reading|document|text|article)\s+(?:clearly\s+states|states|indicates|shows|mentions|points out)\s+that\s+/i,
        ''
    );

    // 10. "In the text/reading/passage..."
    cleaned = cleaned.replace(
        /^(?:In\s+the\s+(?:reading\s+passage|reading\s+text|reading|passage|document|text|article|lesson|material))(?:,\s*|:\s*|\s+)/i,
        ''
    );

    // 11. Các cụm chêm tiếng Anh ở giữa hoặc cuối câu
    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:as\s+)?(?:stated|mentioned|indicated|described|noted|discussed)\s+in\s+the\s+(?:reading\s+passage|reading\s+text|reading|passage|document|text|article|lesson|material)/gi,
        ''
    );

    // 12. "and the text/document/passage" còn sót lại sau tác giả
    cleaned = cleaned.replace(/\s+and\s+the\s+(?:reading\s+passage|reading\s+text|document|text|passage|reading|article|material)\b/gi, '');

    // Làm sạch khoảng trắng thừa và chuẩn hóa viết hoa
    cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
    cleaned = capitalizeFirstChar(cleaned);

    return cleaned;
}

/**
 * Loại bỏ các mẫu tham chiếu meta-tài liệu máy móc khỏi lời giải thích:
 * - "Tài liệu nêu rõ giáo trình..." -> "Giáo trình..."
 * - "The reading clearly states that..." -> "..."
 *
 * @param {string} text - Lời giải thích (explanation)
 * @returns {string} Lời giải thích tự nhiên, khách quan
 */
function sanitizeAcademicExplanation(text = '') {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text;

    // ── TIẾNG VIỆT ──
    cleaned = cleaned.replace(
        /^(?:Tài liệu|Giáo trình|Bài giảng|Đoạn trích)\s+(?:nêu rõ(?:\s+rằng)?|cho biết(?:\s+rằng)?|chỉ rõ(?:\s+rằng)?|khẳng định(?:\s+rằng)?|ghi rõ(?:\s+rằng)?|đề cập(?:\s+rằng)?)(?:\s+giáo trình)?(?:,\s*|:\s*|\s+)/i,
        ''
    );

    cleaned = cleaned.replace(
        /^(?:Theo|Dựa vào|Căn cứ vào)\s+(?:nội dung\s+)?(?:tài liệu(?: này| trên| được cung cấp)?|giáo trình|bài giảng|đoạn trích)(?:,\s*|:\s*|\s+)/i,
        ''
    );

    cleaned = cleaned.replace(/^(?:Tài liệu|Giáo trình|Bài giảng)\s*:\s*/i, '');

    cleaned = cleaned.replace(
        /^tài liệu\s+(?:nêu rõ|chỉ rõ)\s+(?:giáo trình\s*)?/i,
        ''
    );

    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:được\s+)?(?:nêu|ghi|đề cập|trích dẫn)\s+trong\s+(?:tài liệu|giáo trình|bài giảng)(?:\s+(?:này|trên))?/gi,
        ''
    );

    // ── TIẾNG ANH ──
    cleaned = cleaned.replace(
        /^(?:The\s+)?(?:reading\s+passage|reading\s+text|passage|reading|document|text|article)\s+(?:clearly\s+states|states|indicates|shows|mentions|points out|confirms)\s+(?:that\s+)?/i,
        ''
    );

    cleaned = cleaned.replace(
        /^(?:According to|Based on|As stated in|As mentioned in|As shown in)\s+the\s+(?:reading\s+passage|reading\s+text|passage|reading|document|text|article|lesson|material)(?:,\s*|:\s*|\s+)/i,
        ''
    );

    cleaned = cleaned.replace(
        /\s*(?:,\s*)?(?:as\s+)?(?:stated|mentioned|indicated|described|noted)\s+in\s+the\s+(?:reading\s+passage|reading\s+text|passage|reading|document|text|article|lesson|material)/gi,
        ''
    );

    cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
    cleaned = capitalizeFirstChar(cleaned);

    return cleaned;
}

const VALID_QUESTION_TYPES = new Set(['single_choice', 'multiple_choice', 'true_false', 'fill_blank']);

function toDraftQuestion(question) {
    const rawQuestionText = normalizeQuestionText(question);
    const questionText = sanitizeAcademicQuestion(rawQuestionText);
    const rawType = question.questionType || question.question_type || 'single_choice';
    const questionType = VALID_QUESTION_TYPES.has(rawType) ? rawType : 'single_choice';
    const difficulty = VALID_DIFFICULTIES.has(question.difficulty) ? question.difficulty : 'medium';
    let options = Array.isArray(question.options) ? question.options.map(normalizeOption) : [];
    const rawExplanation = compactText(question.explanation || '');
    const explanation = sanitizeAcademicExplanation(rawExplanation);
    const citation = compactText(question.citation || question.sourceCitation || '');

    // Chuẩn hóa cấu trúc options cho từng loại câu nếu cần
    if (questionType === 'true_false') {
        if (options.length === 2) {
            const hasTrueFalse = options.some((o) => /^(đúng|sai|true|false)$/i.test(o.optionText));
            if (!hasTrueFalse) {
                const isEnglish = isEnglishText(questionText) || options.some((o) => /^(true|false)$/i.test(o.optionText));
                if (isEnglish) {
                    options[0].optionText = 'True';
                    options[1].optionText = 'False';
                } else {
                    options[0].optionText = 'Đúng';
                    options[1].optionText = 'Sai';
                }
            }
        }
    } else if (questionType === 'fill_blank' && options.length > 1) {
        // Với fill_blank, chỉ giữ lại đáp án đúng
        const correctOne = options.find((o) => o.isCorrect) || options[0];
        options = [{ ...correctOne, isCorrect: true }];
    }

    return {
        tempId: question.tempId || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        questionText,
        content: questionText,
        questionType,
        question_type: questionType,
        difficulty,
        explanation,
        citation,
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
        if (!VALID_QUESTION_TYPES.has(question.questionType)) {
            errors.push('Một câu hỏi có loại câu hỏi không hợp lệ.');
            continue;
        }
        if (!Array.isArray(question.options) || question.options.length === 0) {
            errors.push('Một câu hỏi không có lựa chọn đáp án.');
            continue;
        }
        if (question.options.some((option) => !option.optionText || option.optionText.length > 1000)) {
            errors.push('Một lựa chọn bị trống hoặc quá dài.');
            continue;
        }

        const correctCount = question.options.filter((option) => option.isCorrect).length;

        if (question.questionType === 'single_choice') {
            if (question.options.length !== 4) {
                errors.push('Câu hỏi trắc nghiệm một đáp án phải có đúng 4 lựa chọn.');
                continue;
            }
            if (correctCount !== 1) {
                errors.push('Câu hỏi trắc nghiệm một đáp án phải có đúng 1 đáp án đúng.');
                continue;
            }
        } else if (question.questionType === 'multiple_choice') {
            if (question.options.length < 3 || question.options.length > 6) {
                errors.push('Câu hỏi nhiều đáp án phải có từ 3 đến 6 lựa chọn.');
                continue;
            }
            if (correctCount < 2 || correctCount >= question.options.length) {
                errors.push('Câu hỏi nhiều đáp án phải có từ 2 đáp án đúng trở lên và không đúng toàn bộ.');
                continue;
            }
            // Đảm bảo thân câu hỏi có ghi chú chọn nhiều đáp án
            if (!question.questionText.includes('(') && !question.questionText.toLowerCase().includes('chọn') && !question.questionText.toLowerCase().includes('select')) {
                const isEnglish = isEnglishText(question.questionText);
                question.questionText = isEnglish
                    ? `${question.questionText} (Select all correct answers)`
                    : `${question.questionText} (Chọn các phương án đúng)`;
                question.content = question.questionText;
            }
        } else if (question.questionType === 'true_false') {
            if (question.options.length !== 2) {
                errors.push('Câu hỏi Đúng/Sai phải có đúng 2 lựa chọn.');
                continue;
            }
            if (correctCount !== 1) {
                errors.push('Câu hỏi Đúng/Sai phải có đúng 1 đáp án đúng.');
                continue;
            }
        } else if (question.questionType === 'fill_blank') {
            if (question.options.length !== 1 || !question.options[0].isCorrect) {
                errors.push('Câu hỏi điền chỗ trống phải có đúng 1 đáp án điền vào.');
                continue;
            }
            // Đảm bảo thân câu hỏi có ký hiệu chỗ trống
            if (!question.questionText.includes('[...]') && !question.questionText.includes('___')) {
                question.questionText = `${question.questionText} [...]`;
                question.content = question.questionText;
            }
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
    isEnglishText,
    sanitizeAcademicQuestion,
    sanitizeAcademicExplanation,
    VALID_QUESTION_TYPES,
};
