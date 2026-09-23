const Joi = require('joi');
const aiQuestionService = require('../../infrastructure/ai/aiQuestionService');
const subscriptionService = require('../subscriptions/subscriptions.service');
const creditReservations = require('../subscriptions/creditReservations.service');
const { ensureTeacherCanUseCategory } = require('../categories/categories.service');
const { logAIQuestionGeneration } = require('./aiGeneration.service');

// Sinh câu hỏi bằng AI (Gemini + fallback cục bộ trong infrastructure/ai) —
// move nguyên văn từ controllers/teacherController.js (ARCH-021).

const aiGenerateRequestSchema = Joi.object({
    categoryId: Joi.number().integer().positive().required().messages({
        'number.base': 'Vui lòng chọn danh mục.',
        'any.required': 'Vui lòng chọn danh mục.',
    }),
    topic: Joi.string().trim().max(255).allow('', null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard', 'mixed').default('medium'),
    distribution: Joi.object({
        easy: Joi.number().integer().min(0).default(0),
        medium: Joi.number().integer().min(0).default(0),
        hard: Joi.number().integer().min(0).default(0),
    }).optional(),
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
        distribution: body.distribution || null,
        questionCount: body.questionCount ?? body.count ?? 5,
        content: body.content ?? body.sourceText ?? '',
    };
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

exports.generateQuestionsWithAI = async (req, res, next) => {
    let reservation = null;
    let teacherId = null;
    try {
        teacherId = req.user.id;
        const normalizedPayload = normalizeAIQuestionPayload(req.body || {});
        const { value, error } = aiGenerateRequestSchema.validate(normalizedPayload, { abortEarly: false, stripUnknown: true });
        if (error) {
            return res.status(400).json({ message: error.details[0].message });
        }

        if (!await ensureTeacherCanUseCategory(teacherId, value.categoryId)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        const creditAvailability = await subscriptionService.checkAiCreditAvailability(teacherId, value.questionCount);
        reservation = await creditReservations.reserveAiCredits(teacherId, value.questionCount, {
            referenceType: 'ai_question_generation',
            metadata: {
                requestedCount: value.questionCount,
                categoryId: value.categoryId,
            },
        });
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

        // DATA-5.1: chỉ trừ AI Credits khi câu hỏi THỰC SỰ do AI sinh ra. Khi
        // Gemini lỗi, generateQuestionsWithAI âm thầm rơi về bộ sinh cục bộ —
        // thuật toán cắt câu từ chính văn bản đầu vào rồi ghép mấy phương án
        // nhiễu cố định. Đó là lưới an toàn để buổi demo không đứng, không phải
        // dịch vụ AI, nên giảng viên không phải trả credits mua bằng tiền thật.
        const isRealAiResult = result.status === 'success' && result.provider !== 'local-draft';

        if (drafts.length > 0 && isRealAiResult) {
            const consumed = await creditReservations.settleAiCreditReservation(
                teacherId,
                reservation.reservationToken,
                drafts.length,
                {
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
                }
            );
            reservation = null;
            subscription = await subscriptionService.getTeacherSubscription(teacherId);
            creditUsage = {
                used: consumed.used,
                remaining: consumed.remaining,
            };
        } else {
            await creditReservations.refundAiCreditReservation(
                teacherId,
                reservation.reservationToken,
                {
                    referenceType: 'ai_question_generation',
                    referenceId: generationLogId,
                    metadata: {
                        requestedCount: value.questionCount,
                        generatedCount: drafts.length,
                        provider: result.provider,
                        model: result.model,
                        reason: 'provider_fallback_or_empty_result',
                    },
                }
            );
            reservation = null;
            subscription = await subscriptionService.getTeacherSubscription(teacherId);
            creditUsage.remaining = subscription.remainingCredits;
        }

        const fallbackNotice = drafts.length > 0
            ? 'AI hiện chưa khả dụng. Hệ thống đã tạo câu hỏi nháp bằng bộ sinh cục bộ và KHÔNG trừ AI Credits — vui lòng rà soát kỹ trước khi dùng.'
            : null;

        res.json({
            success: true,
            message: isRealAiResult
                ? (result.warning || `Đã sinh ${drafts.length} câu hỏi nháp.`)
                : (fallbackNotice || result.warning || 'Không tạo được câu hỏi nháp.'),
            provider: result.provider,
            warning: isRealAiResult ? result.warning : (fallbackNotice || result.warning),
            // Để giao diện phân biệt rõ "AI sinh" với "bộ sinh cục bộ", và nói
            // đúng cho giảng viên biết lần này có bị trừ credits hay không.
            aiGenerated: isRealAiResult,
            creditCharged: isRealAiResult && drafts.length > 0,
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
                aiGenerated: isRealAiResult,
                creditCharged: isRealAiResult && drafts.length > 0,
                creditUsage,
            },
        });
    } catch (error) {
        if (reservation?.reservationToken && teacherId) {
            try {
                await creditReservations.refundAiCreditReservation(
                    teacherId,
                    reservation.reservationToken,
                    { metadata: { reason: 'generation_failed' } }
                );
            } catch (refundError) {
                error.creditRefundError = refundError.message;
            }
        }
        if (error.code === 'AI_CREDIT_LIMIT_EXCEEDED') {
            return sendAiCreditError(res, error);
        }
        next(error);
    }
};
