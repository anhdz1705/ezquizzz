const { removeDiacritics, tokenize } = require('./textUtils');

const VERIFIED_THRESHOLD = 0.45;
const PARTIAL_THRESHOLD = 0.25;

function normalizeForSubstring(text = '') {
    return removeDiacritics(String(text || ''))
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function hasDirectPhraseMatch(citation = '', normalizedSource = '') {
    if (!citation || !normalizedSource) return false;
    const normalizedCitation = normalizeForSubstring(citation);
    if (normalizedCitation.length < 18) return false;

    if (normalizedSource.includes(normalizedCitation)) {
        return true;
    }

    // Kiểm tra các mệnh đề/câu con đủ dài (>= 24 ký tự) của trích dẫn trong nguồn
    const segments = citation
        .split(/[.!?;:\n]+/)
        .map((seg) => normalizeForSubstring(seg))
        .filter((seg) => seg.length >= 24);

    for (const seg of segments) {
        if (normalizedSource.includes(seg)) {
            return true;
        }
    }

    // Kiểm tra cửa sổ trượt 5 từ liên tiếp nếu trích dẫn dài
    const words = normalizedCitation.split(' ').filter(Boolean);
    if (words.length >= 6) {
        for (let i = 0; i <= words.length - 5; i += 2) {
            const phrase = words.slice(i, i + 5).join(' ');
            if (phrase.length >= 20 && normalizedSource.includes(phrase)) {
                return true;
            }
        }
    }

    return false;
}

function computeTokenCoverage(targetSet, sourceSet) {
    if (!targetSet || targetSet.size === 0 || !sourceSet || sourceSet.size === 0) {
        return 0;
    }
    let matched = 0;
    for (const token of targetSet) {
        if (sourceSet.has(token)) {
            matched += 1;
        }
    }
    return matched / targetSet.size;
}

/**
 * Đối chiếu từng câu hỏi AI sinh ra với ngữ cảnh tài liệu gốc để đánh giá độ bám tài liệu (grounding).
 * Không gọi thêm LLM — chạy thuần thuật toán < 2ms, giúp phát hiện câu có nguy cơ ảo giác.
 *
 * @param {Array<object>} questions
 * @param {string} sourceContext
 * @returns {Array<object>}
 */
function verifyQuestionGrounding(questions = [], sourceContext = '') {
    if (!Array.isArray(questions) || questions.length === 0) {
        return [];
    }

    const safeSource = String(sourceContext || '').trim();
    if (!safeSource) {
        return questions.map((q) => ({
            ...q,
            grounding: {
                status: 'unverified',
                score: 0,
                citationMatchRatio: 0,
                contentMatchRatio: 0,
                exactCitationMatch: false,
            },
        }));
    }

    const normalizedSource = normalizeForSubstring(safeSource);
    // Giữ dấu tiếng Việt khi đối chiếu căn cứ để tránh trùng âm tiết ngẫu nhiên (vd: "chuẩn hóa" ≠ "sao Hỏa", "đảm bảo" ≠ "bao nhiêu")
    const sourceTokens = new Set(tokenize(safeSource, { removeAccents: false }));

    return questions.map((question) => {
        const citation = String(question?.citation || '').trim();
        const questionText = String(question?.questionText || question?.content || '').trim();
        const correctOptionText = Array.isArray(question?.options)
            ? question.options
                .filter((opt) => opt?.isCorrect || opt?.is_correct)
                .map((opt) => opt.optionText || opt.option_text || '')
                .join(' ')
            : '';

        const citationTokens = new Set(tokenize(citation, { removeAccents: false }));
        const contentTokens = new Set(tokenize(`${questionText} ${correctOptionText}`, { removeAccents: false }));

        const citationMatchRatio = computeTokenCoverage(citationTokens, sourceTokens);
        const contentMatchRatio = computeTokenCoverage(contentTokens, sourceTokens);
        const exactCitationMatch = hasDirectPhraseMatch(citation, normalizedSource);

        let rawScore;
        if (exactCitationMatch) {
            rawScore = Math.max(0.85, citationMatchRatio);
        } else if (citationTokens.size > 0) {
            rawScore = Math.max(
                citationMatchRatio,
                (citationMatchRatio * 0.55) + (contentMatchRatio * 0.45),
                contentMatchRatio * 0.85
            );
        } else {
            rawScore = Math.min(0.65, contentMatchRatio * 0.75);
        }

        const score = Math.round(Math.max(0, Math.min(1, rawScore)) * 100) / 100;
        let status = 'unverified';
        if (score >= VERIFIED_THRESHOLD) {
            status = 'verified';
        } else if (score >= PARTIAL_THRESHOLD) {
            status = 'partial';
        }

        return {
            ...question,
            grounding: {
                status,
                score,
                citationMatchRatio: Math.round(citationMatchRatio * 100) / 100,
                contentMatchRatio: Math.round(contentMatchRatio * 100) / 100,
                exactCitationMatch,
            },
        };
    });
}

module.exports = {
    VERIFIED_THRESHOLD,
    PARTIAL_THRESHOLD,
    verifyQuestionGrounding,
    hasDirectPhraseMatch,
};
