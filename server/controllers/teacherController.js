const db = require('../db');
const Joi = require('joi');
const aiQuestionService = require('../services/aiQuestionService');
const subscriptionService = require('../services/subscriptionService');
const { ensureTeacherCanUseCategory } = require('../src/modules/categories/categories.service');

const VIETNAMESE_STOP_WORDS = new Set([
    'của', 'và', 'là', 'có', 'cho', 'trong', 'với', 'được', 'những', 'các',
    'một', 'này', 'đó', 'theo', 'khi', 'về', 'từ', 'để', 'hoặc', 'không',
    'người', 'nội', 'dung', 'tài', 'liệu', 'phần', 'đoạn', 'trên',
]);

function compactText(value = '') {
    return String(value).replace(/\s+/g, ' ').trim();
}

function shorten(value = '', maxLength = 170) {
    const text = compactText(value);
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength - 3).trim()}...`;
}

function extractSentences(sourceText) {
    const normalized = compactText(sourceText).replace(/([.!?])\s+/g, '$1|');
    const sentences = normalized
        .split('|')
        .map((sentence) => sentence.replace(/^[-–•\d.)\s]+/, '').trim())
        .filter((sentence) => sentence.length >= 35);

    if (sentences.length) return sentences;
    return [shorten(sourceText, 220)];
}

function extractKeywords(sourceText) {
    const words = compactText(sourceText).toLowerCase().match(/[\p{L}\p{N}-]{4,}/gu) || [];
    const counts = new Map();

    words.forEach((word) => {
        if (VIETNAMESE_STOP_WORDS.has(word)) return;
        counts.set(word, (counts.get(word) || 0) + 1);
    });

    return [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([word]) => word);
}

function buildDistractors(sentences, correctIndex) {
    const distractors = sentences
        .filter((_, index) => index !== correctIndex)
        .map((sentence) => shorten(sentence))
        .filter(Boolean);

    const fallback = [
        'Nội dung này không được đoạn tài liệu nhấn mạnh.',
        'Nhận định này tách rời khỏi chủ đề chính của tài liệu.',
        'Ý này chưa phản ánh đúng mối liên hệ được trình bày.',
        'Đây là cách diễn giải quá rộng so với nội dung đã cho.',
    ];

    return [...distractors, ...fallback].slice(0, 3);
}

function buildGeneratedQuestionDrafts({ sourceText, count, difficulty }) {
    const sentences = extractSentences(sourceText);
    const keywords = extractKeywords(sourceText);
    const stems = [
        (keyword) => `Theo nội dung đã nhập, nhận định nào đúng về "${keyword}"?`,
        () => 'Ý nào sau đây phản ánh đúng nội dung trọng tâm của tài liệu?',
        () => 'Nhận định nào phù hợp nhất với đoạn tài liệu đã cung cấp?',
        (keyword) => `Khi phân tích chủ đề "${keyword}", lựa chọn nào là chính xác?`,
    ];

    return Array.from({ length: count }, (_, index) => {
        const correctIndex = index % sentences.length;
        const keyword = keywords[index % Math.max(keywords.length, 1)] || 'chủ đề chính';
        const correctText = shorten(sentences[correctIndex]);
        const distractors = buildDistractors(sentences, correctIndex);
        const correctPosition = index % 4;
        const optionTexts = [...distractors];
        optionTexts.splice(correctPosition, 0, correctText);

        return {
            content: stems[index % stems.length](keyword),
            topic: keyword,
            difficulty,
            explanation: `Đáp án đúng được rút ra trực tiếp từ đoạn tài liệu: "${correctText}"`,
            options: optionTexts.slice(0, 4).map((optionText, optionIndex) => ({
                option_text: optionText,
                is_correct: optionIndex === correctPosition,
            })),
        };
    });
}

const aiQuestionSchema = Joi.object({
    sourceText: Joi.string().trim().min(80).max(12000).required().messages({
        'string.empty': 'Vui lòng nhập nội dung tài liệu.',
        'string.min': 'Nội dung tài liệu cần tối thiểu 80 ký tự để sinh câu hỏi.',
        'string.max': 'Nội dung tài liệu không được vượt quá 12000 ký tự.',
        'any.required': 'Vui lòng nhập nội dung tài liệu.',
    }),
    category_id: Joi.number().integer().positive().required().messages({
        'number.base': 'Vui lòng chọn danh mục.',
        'any.required': 'Vui lòng chọn danh mục.',
    }),
    difficulty: Joi.string().valid('easy', 'medium', 'hard').default('medium'),
    count: Joi.number().integer().min(1).max(10).default(5).messages({
        'number.min': 'Số câu hỏi tối thiểu là 1.',
        'number.max': 'Số câu hỏi tối đa là 10.',
    }),
});

const aiGenerateRequestSchema = Joi.object({
    categoryId: Joi.number().integer().positive().required().messages({
        'number.base': 'Vui lòng chọn danh mục.',
        'any.required': 'Vui lòng chọn danh mục.',
    }),
    topic: Joi.string().trim().max(255).allow('', null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard').default('medium'),
    questionCount: Joi.number().integer().min(1).max(aiQuestionService.getMaxQuestionCount()).default(5).messages({
        'number.min': 'Số câu hỏi tối thiểu là 1.',
        'number.max': `Số câu hỏi tối đa là ${aiQuestionService.getMaxQuestionCount()}.`,
    }),
    content: Joi.string().trim().min(80).max(aiQuestionService.getMaxContentLength()).required().messages({
        'string.empty': 'Vui lòng nhập nội dung tài liệu.',
        'string.min': 'Nội dung bài học quá ngắn. Vui lòng cung cấp thêm thông tin để AI tạo câu hỏi chất lượng hơn.',
        'string.max': `Nội dung tài liệu không được vượt quá ${aiQuestionService.getMaxContentLength()} ký tự.`,
        'any.required': 'Vui lòng nhập nội dung tài liệu.',
    }),
});

function normalizeAIQuestionPayload(body = {}) {
    return {
        categoryId: body.categoryId ?? body.category_id,
        topic: body.topic || '',
        difficulty: body.difficulty || 'medium',
        questionCount: body.questionCount ?? body.count ?? 5,
        content: body.content ?? body.sourceText ?? '',
    };
}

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

function sendAiCreditError(res, error) {
    return res.status(error.statusCode || 403).json({
        success: false,
        code: error.code || 'AI_CREDIT_LIMIT_EXCEEDED',
        message: error.message,
        subscription: error.subscription,
        limitType: error.limitType,
    });
}

// ─── Teacher Subscription / AI Credits ─────────────────────────

exports.generateQuestionsWithAI = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const normalizedPayload = normalizeAIQuestionPayload(req.body || {});
        const { value, error } = aiGenerateRequestSchema.validate(normalizedPayload, { abortEarly: false, stripUnknown: true });
        if (error) {
            return res.status(400).json({ message: error.details[0].message });
        }

        if (!await ensureTeacherCanUseCategory(teacherId, value.categoryId)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        const creditAvailability = await subscriptionService.checkAiCreditAvailability(teacherId, value.questionCount);
        const result = await aiQuestionService.generateQuestionsWithAI({
            ...value,
            teacherId,
        });
        const generationLogId = await logAIQuestionGeneration({
            teacherId,
            categoryId: value.categoryId,
            topic: value.topic,
            difficulty: value.difficulty,
            questionCount: value.questionCount,
            provider: result.provider,
            model: result.model,
            inputLength: value.content.length,
            generatedCount: result.questions.length,
            status: result.status,
            errorMessage: result.internalError,
        });
        const drafts = result.questions;
        let subscription = creditAvailability.subscription;
        let creditUsage = {
            used: 0,
            remaining: subscription.remainingCredits,
        };

        if (drafts.length > 0) {
            const consumed = await subscriptionService.consumeAiCredits(teacherId, drafts.length, {
                reason: 'AI question generation',
                referenceType: 'ai_question_generation',
                referenceId: generationLogId,
                metadata: {
                    requestedCount: value.questionCount,
                    generatedCount: drafts.length,
                    provider: result.provider,
                    model: result.model,
                    categoryId: value.categoryId,
                },
            });
            subscription = await subscriptionService.getTeacherSubscription(teacherId);
            creditUsage = {
                used: consumed.used,
                remaining: consumed.remaining,
            };
        }

        res.json({
            success: true,
            message: result.warning || `Đã sinh ${drafts.length} câu hỏi nháp.`,
            provider: result.provider,
            warning: result.warning,
            questions: drafts,
            data: drafts,
            creditUsage,
            subscription: {
                planCode: subscription.planCode,
                planName: subscription.planName,
                remainingCredits: subscription.remainingCredits,
                usedCredits: subscription.usedCredits,
                aiCreditsPerMonth: subscription.aiCreditsPerMonth,
                maxAiQuestionsPerRequest: subscription.maxAiQuestionsPerRequest,
                periodStart: subscription.periodStart,
                periodEnd: subscription.periodEnd,
            },
            meta: {
                requestedCount: value.questionCount,
                generatedCount: drafts.length,
                model: result.model,
                creditUsage,
            },
        });
    } catch (error) {
        if (error.code === 'AI_CREDIT_LIMIT_EXCEEDED') {
            return sendAiCreditError(res, error);
        }
        next(error);
    }
};
