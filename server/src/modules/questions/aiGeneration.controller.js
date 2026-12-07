const Joi = require('joi');
const db = require('../../infrastructure/database/pool');
const aiQuestionService = require('../../infrastructure/ai/aiQuestionService');
const duplicateDetector = require('../../infrastructure/ai/duplicateDetector');
const { ensureTeacherCanUseCategory } = require('../categories/categories.service');
const { getTeacherCoursePermissions } = require('./questions.service');
const { logAIQuestionGeneration } = require('./aiGeneration.service');

// Sinh câu hỏi bằng AI cho giảng viên
const aiGenerateRequestSchema = Joi.object({
    categoryId: Joi.number().integer().positive().optional().allow(null),
    courseId: Joi.number().integer().positive().allow(null).optional(),
    cloId: Joi.number().integer().positive().allow(null).optional(),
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
    content: Joi.string().trim().min(50).max(aiQuestionService.getMaxContentLength()).required().messages({
        'string.empty': 'Vui lòng nhập nội dung tài liệu.',
        'string.min': 'Nội dung bài học quá ngắn. Vui lòng cung cấp tối thiểu 50 ký tự để AI tạo câu hỏi chất lượng hơn.',
        'string.max': `Nội dung tài liệu không được vượt quá ${aiQuestionService.getMaxContentLength()} ký tự.`,
        'any.required': 'Vui lòng nhập nội dung tài liệu.',
    }),
    excludeQuestions: Joi.array().items(Joi.string().trim().max(500)).max(30).optional(),
});

function normalizeAIQuestionPayload(body = {}) {
    return {
        categoryId: body.categoryId ?? body.category_id ?? null,
        courseId: body.courseId ?? body.course_id ?? null,
        cloId: body.cloId ?? body.clo_id ?? null,
        topic: body.topic || '',
        difficulty: body.difficulty || 'medium',
        distribution: body.distribution || null,
        questionType: body.questionType || body.question_type || 'auto',
        language: body.language || 'auto',
        questionCount: body.questionCount ?? body.count ?? 5,
        content: body.content ?? body.sourceText ?? '',
        excludeQuestions: Array.isArray(body.excludeQuestions)
            ? body.excludeQuestions.map((q) => String(q || '').trim()).filter(Boolean).slice(0, 30)
            : undefined,
    };
}

exports.generateQuestionsWithAI = async (req, res, _next) => {
    const startedAt = Date.now();
    let validatedInput = null;
    try {
        const teacherId = req.user.id;
        const normalizedPayload = normalizeAIQuestionPayload(req.body || {});

        if (!normalizedPayload.categoryId) {
            const [defaultCats] = await db.query('SELECT id FROM quiz_categories ORDER BY id ASC LIMIT 1');
            if (defaultCats.length > 0) {
                normalizedPayload.categoryId = defaultCats[0].id;
            }
        }

        const { value, error } = aiGenerateRequestSchema.validate(normalizedPayload, { abortEarly: false, stripUnknown: true });
        if (error) {
            return res.status(400).json({ message: error.details[0].message });
        }
        validatedInput = value;

        if (value.categoryId && !await ensureTeacherCanUseCategory(teacherId, value.categoryId)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        let courseClos = [];
        let courseMeta = null;
        if (value.courseId) {
            const perms = await getTeacherCoursePermissions(teacherId, value.courseId);
            if (!perms.canAuthor) {
                return res.status(403).json({
                    code: 'QUESTION_AUTHOR_REQUIRED',
                    message: 'Bạn chưa được phân công nhiệm vụ biên soạn ngân hàng câu hỏi cho học phần này.',
                });
            }
            const [[courseRows], [closRows]] = await Promise.all([
                db.query(
                    'SELECT id, code, name FROM courses WHERE id = ? LIMIT 1',
                    [value.courseId]
                ),
                db.query(
                    `SELECT id, code, description, bloom_level
                     FROM course_clos
                     WHERE course_id = ? AND is_active = TRUE
                     ORDER BY sort_order ASC, id ASC`,
                    [value.courseId]
                ),
            ]);
            courseMeta = courseRows?.[0] || null;
            if (value.cloId) {
                const matchedTargetClo = closRows.find((c) => Number(c.id) === Number(value.cloId));
                courseClos = matchedTargetClo ? [matchedTargetClo] : closRows;
            } else {
                courseClos = closRows;
            }
        }

        const abortController = new AbortController();
        const handleClientClose = () => {
            if (!res.writableEnded) {
                abortController.abort();
            }
        };
        res.on('close', handleClientClose);

        let result;
        try {
            result = await aiQuestionService.generateQuestionsWithAI({
                ...value,
                courseCode: courseMeta?.code || '',
                courseName: courseMeta?.name || '',
                clos: courseClos,
                teacherId,
            }, {
                signal: abortController.signal,
            });
        } finally {
            res.off('close', handleClientClose);
        }

        if (abortController.signal.aborted || res.writableEnded) {
            return undefined;
        }

        await logAIQuestionGeneration({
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
                    {
                        courseId: value.courseId,
                        categoryId: value.categoryId,
                    }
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

        const durationMs = Date.now() - startedAt;
        const verifiedCount = drafts.filter((d) => d.grounding?.status === 'verified').length;
        const unverifiedCount = drafts.filter((d) => d.grounding?.status === 'unverified').length;

        return res.json({
            success: true,
            message: result.warning || `Đã sinh ${drafts.length} câu hỏi AI thành công.`,
            provider: result.provider,
            model: result.model,
            warning: result.warning,
            aiGenerated: true,
            detectedLanguage: result.detectedLanguage || value.language || 'vi',
            questions: drafts,
            data: drafts,
            meta: {
                requestedCount: value.questionCount,
                generatedCount: drafts.length,
                duplicateCount: drafts.filter((d) => d.similarity?.status === 'duplicate').length,
                similarCount: drafts.filter((d) => d.similarity?.status === 'similar').length,
                verifiedCount,
                unverifiedCount,
                durationMs,
                model: result.model,
                aiGenerated: true,
            },
        });
    } catch (error) {
        if (error?.code === 'CLIENT_ABORTED' || res.writableEnded) {
            return undefined;
        }
        const statusCode = error.statusCode && error.statusCode >= 400 && error.statusCode < 600
            ? error.statusCode
            : 502;
        const durationMs = Date.now() - startedAt;

        if (validatedInput && req.user?.id) {
            await logAIQuestionGeneration({
                teacherId: req.user.id,
                categoryId: validatedInput.categoryId,
                topic: validatedInput.topic,
                difficulty: validatedInput.difficulty,
                questionCount: validatedInput.questionCount,
                provider: 'gemini',
                model: error.model || process.env.GEMINI_MODEL || aiQuestionService.DEFAULT_GEMINI_MODEL,
                inputLength: validatedInput.content?.length || 0,
                generatedCount: 0,
                status: 'failed',
                errorMessage: `[HTTP ${statusCode} | ${durationMs}ms] ${error.message || 'Unknown error'}`,
            });
        }

        return res.status(statusCode).json({
            success: false,
            code: error.code || undefined,
            message: error.message || 'Không thể sinh câu hỏi bằng AI lúc này. Vui lòng thử lại sau.',
        });
    }
};
