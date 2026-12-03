export const AI_CONTENT_LIMIT = 250000;
export const AI_QUESTION_MAX = 10;

export const VALID_QUESTION_TYPES = ['single_choice', 'multiple_choice', 'true_false', 'fill_blank'];

export const QUESTION_TYPE_LABELS = {
    single_choice: 'Một đáp án',
    multiple_choice: 'Nhiều đáp án',
    true_false: 'Đúng / Sai',
    fill_blank: 'Điền từ khuyết',
};

export function cleanAIText(value = '') {
    return String(value || '').replace(/\s+/g, ' ').trim();
}


export function inferQuestionType(question = {}) {
    const rawType = question.questionType || question.question_type;
    if (VALID_QUESTION_TYPES.includes(rawType)) return rawType;

    const options = Array.isArray(question.options) ? question.options : [];
    if (options.length === 1 || /\[\.\.\.\]|_{3,}/.test(question.questionText || question.content || '')) {
        return 'fill_blank';
    }
    if (options.length === 2) {
        const text0 = String(options[0]?.optionText || options[0]?.text || '').trim().toLowerCase();
        const text1 = String(options[1]?.optionText || options[1]?.text || '').trim().toLowerCase();
        if (
            (text0 === 'đúng' && text1 === 'sai') ||
            (text0 === 'true' && text1 === 'false') ||
            (text0 === 'sai' && text1 === 'đúng')
        ) {
            return 'true_false';
        }
    }
    const correctCount = options.filter((o) => Boolean(o.isCorrect ?? o.is_correct ?? o.correct)).length;
    if (correctCount > 1) {
        return 'multiple_choice';
    }

    return 'single_choice';
}

export function normalizeAIDraft(question = {}, index = 0, fallbackDifficulty = 'medium') {
    const questionType = inferQuestionType(question);
    const rawOptions = Array.isArray(question.options) ? question.options : [];

    let normalizedOptions = [];

    if (questionType === 'fill_blank') {
        const firstOption = rawOptions[0];
        const answerText = firstOption?.optionText || firstOption?.option_text || firstOption?.text || '';
        normalizedOptions = [{
            optionText: answerText,
            isCorrect: true,
        }];
    } else if (questionType === 'true_false') {
        const questionText = String(question.questionText || question.content || '');
        const hasVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(questionText);
        const isEnglish = rawOptions.some((o) => /^(true|false)$/i.test(o.optionText || o.option_text || o.text || ''))
            || (!hasVietnamese && /\b(the|is|are|was|were|true|false)\b/i.test(questionText));

        const trueLabel = isEnglish ? 'True' : 'Đúng';
        const falseLabel = isEnglish ? 'False' : 'Sai';

        const isTrueCorrect = rawOptions.length >= 2
            ? Boolean(rawOptions[0]?.isCorrect ?? rawOptions[0]?.is_correct ?? rawOptions[0]?.correct)
            : true;
        normalizedOptions = [
            { optionText: trueLabel, isCorrect: isTrueCorrect },
            { optionText: falseLabel, isCorrect: !isTrueCorrect },
        ];
    } else if (questionType === 'multiple_choice') {
        normalizedOptions = rawOptions.map((opt) => ({
            optionText: opt.optionText || opt.option_text || opt.text || '',
            isCorrect: Boolean(opt.isCorrect ?? opt.is_correct ?? opt.correct),
        }));
        while (normalizedOptions.length < 3) {
            normalizedOptions.push({ optionText: '', isCorrect: false });
        }
        if (normalizedOptions.length > 6) {
            normalizedOptions = normalizedOptions.slice(0, 6);
        }
    } else {
        // single_choice
        const sourceOptions = rawOptions.slice(0, 4);
        while (sourceOptions.length < 4) {
            sourceOptions.push({ optionText: '' });
        }
        const firstCorrect = sourceOptions.findIndex((option) => Boolean(option.isCorrect ?? option.is_correct ?? option.correct));
        const correctIndex = firstCorrect >= 0 ? firstCorrect : 0;
        normalizedOptions = sourceOptions.map((option, optionIndex) => ({
            optionText: option.optionText || option.option_text || option.text || '',
            isCorrect: optionIndex === correctIndex,
        }));
    }

    const safeFallback = ['easy', 'medium', 'hard'].includes(fallbackDifficulty) ? fallbackDifficulty : 'medium';
    const safeDifficulty = ['easy', 'medium', 'hard'].includes(question.difficulty) ? question.difficulty : safeFallback;

    const similarity = question.similarity ? {
        status: question.similarity.status || 'new',
        score: typeof question.similarity.score === 'number' ? question.similarity.score : 0,
        matchedQuestionId: question.similarity.matchedQuestionId ?? null,
        matchedContent: question.similarity.matchedContent ?? null,
        matchedAnswer: question.similarity.matchedAnswer ?? null,
        matchSource: question.similarity.matchSource ?? null,
        matchType: question.similarity.matchType ?? null,
    } : null;

    const grounding = question.grounding ? {
        status: question.grounding.status || 'partial',
        score: typeof question.grounding.score === 'number' ? question.grounding.score : 0,
        citationMatchRatio: typeof question.grounding.citationMatchRatio === 'number' ? question.grounding.citationMatchRatio : 0,
        contentMatchRatio: typeof question.grounding.contentMatchRatio === 'number' ? question.grounding.contentMatchRatio : 0,
        exactCitationMatch: Boolean(question.grounding.exactCitationMatch),
    } : null;

    // Câu hỏi trùng lặp cao (status === 'duplicate') mặc định bỏ chọn để tránh trùng trong ngân hàng
    const isDuplicate = similarity?.status === 'duplicate';
    const defaultSelected = isDuplicate ? false : (question.selected ?? true);

    const rawCitation = question.citation || question.source_citation || '';
    const citation = typeof rawCitation === 'string' ? cleanAIText(rawCitation) : '';

    let visualHint = null;
    if (question.visualHint && typeof question.visualHint === 'object') {
        const hasImage = Boolean(question.visualHint.hasImage);
        const description = cleanAIText(question.visualHint.description || '');
        const suggestedCaption = cleanAIText(question.visualHint.suggestedCaption || '');
        if (hasImage || description || suggestedCaption) {
            visualHint = {
                hasImage: hasImage || Boolean(description),
                description,
                suggestedCaption,
            };
        }
    }

    const rawSvg = typeof question.svgDiagram === 'string'
        ? question.svgDiagram
        : (typeof question.svg === 'string' ? question.svg : '');
    const svgDiagram = rawSvg && rawSvg.includes('<svg') ? rawSvg.trim() : null;

    const imageUrl = typeof question.imageUrl === 'string'
        ? question.imageUrl.trim()
        : (typeof question.image_url === 'string' ? question.image_url.trim() : '');

    return {
        tempId: question.tempId || `ai-${Date.now()}-${index}`,
        selected: defaultSelected,
        questionType,
        citation,
        visualHint,
        svgDiagram,
        imageUrl,
        questionText: question.questionText || question.content || '',
        difficulty: safeDifficulty,
        explanation: question.explanation || '',
        similarity,
        grounding,
        options: normalizedOptions,
        courseId: question.courseId || question.course_id || null,
        cloCode: question.cloCode || question.clo_code || null,
        cloId: question.cloId || question.clo_id || null,
        bloomLevel: question.bloomLevel || question.bloom_level || null,
    };
}

export function validateAIDraft(draft) {
    if (!cleanAIText(draft.questionText)) return 'Câu hỏi chưa có nội dung.';
    if (!['easy', 'medium', 'hard'].includes(draft.difficulty)) return 'Độ khó không hợp lệ.';

    const type = draft.questionType || 'single_choice';
    if (!VALID_QUESTION_TYPES.includes(type)) return 'Loại câu hỏi không hợp lệ.';
    if (!Array.isArray(draft.options) || draft.options.length === 0) return 'Câu hỏi thiếu danh sách đáp án.';

    if (type === 'fill_blank') {
        if (draft.options.length !== 1) return 'Câu hỏi điền từ cần 1 đáp án chính xác.';
        if (!cleanAIText(draft.options[0]?.optionText)) return 'Không được để trống đáp án điền.';
        return '';
    }

    if (type === 'true_false') {
        if (draft.options.length !== 2) return 'Câu hỏi Đúng/Sai cần đúng 2 phương án.';
        if (draft.options.some((option) => !cleanAIText(option.optionText))) return 'Không được để trống lựa chọn.';
        if (draft.options.filter((option) => option.isCorrect).length !== 1) return 'Cần chọn đúng 1 đáp án đúng.';
        return '';
    }

    if (type === 'multiple_choice') {
        if (draft.options.length < 3 || draft.options.length > 6) return 'Câu hỏi nhiều đáp án cần từ 3 đến 6 lựa chọn.';
        if (draft.options.some((option) => !cleanAIText(option.optionText))) return 'Không được để trống lựa chọn.';
        if (draft.options.filter((option) => option.isCorrect).length < 2) return 'Câu hỏi nhiều đáp án cần chọn ít nhất 2 đáp án đúng.';
        return '';
    }

    // single_choice
    if (draft.options.length !== 4) return 'Mỗi câu cần đúng 4 lựa chọn.';
    if (draft.options.some((option) => !cleanAIText(option.optionText))) return 'Không được để trống lựa chọn.';
    if (draft.options.filter((option) => option.isCorrect).length !== 1) return 'Cần chọn đúng 1 đáp án đúng.';
    return '';
}

export const AI_DRAFTS_STORAGE_KEY = 'ezquizzz_teacher_ai_drafts_v2';
export const DRAFT_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày

export function loadSavedAiDrafts() {
    try {
        const raw = localStorage.getItem(AI_DRAFTS_STORAGE_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.drafts) || data.drafts.length === 0) return null;
        if (Date.now() - (data.savedAt || 0) > DRAFT_EXPIRY_MS) {
            localStorage.removeItem(AI_DRAFTS_STORAGE_KEY);
            return null;
        }
        return data;
    } catch {
        return null;
    }
}

const MAX_CACHED_SOURCE_CHARS = 12000;
const MAX_CACHED_DATA_IMAGE_CHARS = 50000;

function sanitizeDraftForStorage(draft, { stripAllImages = false } = {}) {
    const rawImage = typeof draft?.imageUrl === 'string' ? draft.imageUrl : '';
    const shouldDropImage = stripAllImages
        || (rawImage.startsWith('data:image/') && rawImage.length > MAX_CACHED_DATA_IMAGE_CHARS);
    return shouldDropImage
        ? { ...draft, imageUrl: '' }
        : draft;
}

export function saveAiDraftsToStorage(drafts, form, providerInfo) {
    try {
        if (!drafts || drafts.length === 0) {
            localStorage.removeItem(AI_DRAFTS_STORAGE_KEY);
            return;
        }
        const safeSourceText = typeof form?.sourceText === 'string'
            ? form.sourceText.slice(0, MAX_CACHED_SOURCE_CHARS)
            : '';
        const buildPayload = ({ includeSource = true, stripAllImages = false } = {}) => ({
            drafts: drafts.map((draft) => sanitizeDraftForStorage(draft, { stripAllImages })),
            form: {
                category_id: form?.category_id,
                course_id: form?.course_id || '',
                clo_id: form?.clo_id || '',
                topic: form?.topic || '',
                difficulty: form?.difficulty || 'medium',
                questionType: form?.questionType || 'auto',
                language: form?.language || 'auto',
                count: form?.count || 5,
                distribution: form?.distribution,
                sourceText: includeSource ? safeSourceText : '',
            },
            providerInfo: providerInfo || null,
            savedAt: Date.now(),
        });

        try {
            localStorage.setItem(AI_DRAFTS_STORAGE_KEY, JSON.stringify(buildPayload()));
        } catch (quotaError) {
            // Nếu bộ nhớ trình duyệt gần đầy (QuotaExceededError), thử lưu bản gọn không kèm sourceText & ảnh inline
            localStorage.setItem(
                AI_DRAFTS_STORAGE_KEY,
                JSON.stringify(buildPayload({ includeSource: false, stripAllImages: true }))
            );
            console.warn('[AiQuestionModal] Cached compact drafts after storage quota warning:', quotaError?.message);
        }
    } catch (e) {
        console.warn('[AiQuestionModal] Failed to cache drafts:', e);
    }
}

export function clearSavedAiDrafts() {
    try {
        localStorage.removeItem(AI_DRAFTS_STORAGE_KEY);
    } catch {
        // ignore
    }
}


