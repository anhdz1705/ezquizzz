const Joi = require('joi');
const db = require('../../infrastructure/database/pool');
const aiQuestionService = require('../../infrastructure/ai/aiQuestionService');
const duplicateDetector = require('../../infrastructure/ai/duplicateDetector');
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
    courseId: Joi.number().integer().positive().allow(null).optional(),
    topic: Joi.string().trim().max(255).allow('', null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard', 'mixed').default('medium'),
    distribution: Joi.object({
        easy: Joi.number().integer().min(0).default(0),
        medium: Joi.number().integer().min(0).default(0),
        hard: Joi.number().integer().min(0).default(0),
    }).allow(null).optional(),
    questionType: Joi.string().valid('auto', 'single_choice', 'multiple_choice', 'true_false', 'fill_blank').default('auto'),
    question_type: Joi.string().valid('auto', 'single_choice', 'multiple_choice', 'true_false', 'fill_blank').optional(),
    language: Joi.string().valid('auto', 'vi', 'en').default('auto'),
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
        courseId: body.courseId ?? body.course_id ?? null,
        topic: body.topic || '',
        difficulty: body.difficulty || 'medium',
        distribution: body.distribution || null,
        questionType: body.questionType || body.question_type || 'auto',
        language: body.language || 'auto',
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

exports.generateQuestionsWithAI = async (req, res, _next) => {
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

        let courseClos = [];
        if (value.courseId) {
            const [closRows] = await db.query(
                `SELECT id, code, description, bloom_level
                 FROM course_clos
                 WHERE course_id = ? AND is_active = TRUE
                 ORDER BY sort_order ASC, id ASC`,
                [value.courseId]
            );
            courseClos = closRows;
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
            clos: courseClos,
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
        let drafts = result.questions || [];
        if (drafts.length > 0) {
            try {
                const existingQuestions = await duplicateDetector.loadExistingQuestions(
                    teacherId,
                    value.categoryId
                );
                drafts = duplicateDetector.detectDuplicates(drafts, existingQuestions);
            } catch (detectorError) {
                console.warn('[AI Question] Duplicate detection failed gracefully:', detectorError.message);
                drafts = drafts.map((draft) => ({
                    ...draft,
                    similarity: {
                        status: 'new',
                        score: 0,
                        matchedQuestionId: null,
                        matchedContent: null,
                    },
                }));
            }
        }
        let subscription = creditAvailability.subscription;
        let creditUsage = {
            used: 0,
            remaining: subscription.remainingCredits,
        };

        if (drafts.length > 0) {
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
                        generatedCount: 0,
                        provider: result.provider,
                        model: result.model,
                        reason: 'empty_ai_result',
                    },
                }
            );
            reservation = null;
            subscription = await subscriptionService.getTeacherSubscription(teacherId);
            creditUsage.remaining = subscription.remainingCredits;
        }

        res.json({
            success: true,
            message: result.warning || `Đã sinh ${drafts.length} câu hỏi AI thành công.`,
            provider: result.provider,
            model: result.model,
            warning: result.warning,
            aiGenerated: true,
            detectedLanguage: result.detectedLanguage || value.language || 'vi',
            creditCharged: drafts.length > 0,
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
                duplicateCount: drafts.filter((d) => d.similarity?.status === 'duplicate').length,
                similarCount: drafts.filter((d) => d.similarity?.status === 'similar').length,
                model: result.model,
                aiGenerated: true,
                creditCharged: drafts.length > 0,
                creditUsage,
            },
        });
    } catch (error) {
        if (reservation?.reservationToken && teacherId) {
            try {
                await creditReservations.refundAiCreditReservation(
                    teacherId,
                    reservation.reservationToken,
                    { metadata: { reason: 'generation_failed', error: error.message } }
                );
            } catch (refundError) {
                error.creditRefundError = refundError.message;
            }
        }
        if (error.code === 'AI_CREDIT_LIMIT_EXCEEDED') {
            return sendAiCreditError(res, error);
        }
        const statusCode = error.statusCode && error.statusCode >= 400 && error.statusCode < 600
            ? error.statusCode
            : 502;
        return res.status(statusCode).json({
            success: false,
            message: error.message || 'Không thể sinh câu hỏi bằng AI lúc này. Vui lòng thử lại sau.',
        });
    }
};
