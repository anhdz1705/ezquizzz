const db = require('../db');
const Joi = require('joi');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { writeAvatarFile } = require('../src/infrastructure/storage/avatarStorage');
const aiQuestionService = require('../services/aiQuestionService');
const subscriptionService = require('../services/subscriptionService');
const authSessionService = require('../services/authSessionService');
const subscriptionPolicy = require('../services/subscriptionPolicy');
const attemptStateService = require('../services/attemptStateService');
const { ensureTeacherCanUseCategory } = require('../src/modules/categories/categories.service');
const {
    buildSecuritySummary,
    calculateViolationLevel,
    getMostCommonViolation,
    parseSecurityLog,
} = require('../utils/antiCheatUtils');

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const allowedAvatarTypes = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};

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

const teacherProfileSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required().messages({
        'string.empty': 'Vui lòng nhập họ tên.',
        'string.min': 'Họ tên phải có ít nhất 2 ký tự.',
        'string.max': 'Họ tên không được vượt quá 100 ký tự.',
        'any.required': 'Vui lòng nhập họ tên.',
    }),
    phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('', null).messages({
        'string.pattern.base': 'Số điện thoại không hợp lệ. Vui lòng nhập số 10 chữ số bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
    }),
    bio: Joi.string().trim().max(500).allow('', null).messages({
        'string.max': 'Giới thiệu không được vượt quá 500 ký tự.',
    }),
    password: Joi.string().allow('', null),
    newPassword: Joi.string().min(8).max(72).allow('', null).messages({
        'string.min': 'Mật khẩu mới cần tối thiểu 8 ký tự.',
        'string.max': 'Mật khẩu mới không được vượt quá 72 ký tự.',
    }),
}).unknown(false);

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

function getBaseUrl(req) {
    if (!req) return '';
    return `${req.protocol}://${req.get('host')}`;
}

function getPublicAvatarUrl(req, avatarUrl) {
    if (!avatarUrl) return null;
    if (/^https?:\/\//i.test(avatarUrl)) return avatarUrl;
    const baseUrl = getBaseUrl(req);
    return baseUrl ? `${baseUrl}${avatarUrl}` : avatarUrl;
}

async function readRequestBody(req, maxBytes) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes) {
            const error = new Error('File ảnh vượt quá dung lượng 2MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

function parseMultipartBody(buffer, boundary) {
    const body = buffer.toString('latin1');
    const parts = body.split(`--${boundary}`);
    const fields = {};
    let file = null;

    parts.forEach((part) => {
        if (!part || part === '--\r\n' || part === '--') return;
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd === -1) return;

        const rawHeaders = part.slice(0, headerEnd);
        let content = part.slice(headerEnd + 4);
        if (content.endsWith('\r\n')) content = content.slice(0, -2);
        if (content.endsWith('--')) content = content.slice(0, -2);

        const nameMatch = rawHeaders.match(/name="([^"]+)"/);
        if (!nameMatch) return;

        const fieldName = nameMatch[1];
        const fileNameMatch = rawHeaders.match(/filename="([^"]*)"/);
        const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i);

        if (fileNameMatch && fileNameMatch[1]) {
            file = {
                fieldName,
                originalName: Buffer.from(fileNameMatch[1], 'latin1').toString('utf8'),
                mimeType: typeMatch?.[1]?.trim().toLowerCase() || 'application/octet-stream',
                buffer: Buffer.from(content, 'latin1'),
            };
        } else {
            fields[fieldName] = Buffer.from(content, 'latin1').toString('utf8').trim();
        }
    });

    return { fields, file };
}

async function getTeacherProfileData(teacherId, fallback = {}, req = null) {
    const [rows] = await db.query(`
        SELECT u.id, u.name, u.email, u.avatar, p.phone, p.bio
        FROM users u
        LEFT JOIN teacher_profiles p ON p.user_id = u.id
        WHERE u.id = ?
    `, [teacherId]);

    const row = rows[0] || {
        id: teacherId,
        name: fallback.name,
        email: fallback.email,
        avatar: fallback.avatar || null,
    };
    return {
        ...row,
        avatarUrl: getPublicAvatarUrl(req, row.avatar),
    };
}

// ─── Dashboard Stats ────────────────────────────────
exports.getDashboardStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [[quizStats], [questionStats], [attemptStats], [recentQuizzes], [difficultyDistribution], [categoryDifficultyDistribution]] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total, SUM(status='published') AS published, SUM(status='draft') AS draft FROM quizzes WHERE created_by = ?`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total FROM questions WHERE created_by = ? AND status = 'active'`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(a.score),1),0) AS avgScore, COUNT(DISTINCT a.user_id) AS uniqueStudents FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE q.created_by = ? AND a.status = 'submitted'`, [teacherId]),
            db.query(`SELECT q.id, q.title, q.status, q.difficulty, q.question_count, q.created_at, c.name AS categoryName, (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts, (SELECT COALESCE(ROUND(AVG(qa.score),1),0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS avgScore FROM quizzes q JOIN quiz_categories c ON c.id = q.category_id WHERE q.created_by = ? ORDER BY q.updated_at DESC LIMIT 5`, [teacherId]),
            db.query(
                `SELECT COALESCE(q.difficulty, 'medium') AS difficulty,
                        COUNT(q.id) AS questionCount
                 FROM questions q
                 WHERE q.created_by = ?
                   AND q.status = 'active'
                 GROUP BY COALESCE(q.difficulty, 'medium')`,
                [teacherId]
            ),
            db.query(
                `SELECT c.id AS categoryId,
                        c.name AS categoryName,
                        COALESCE(q.difficulty, 'medium') AS difficulty,
                        COUNT(q.id) AS questionCount
                 FROM questions q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE q.created_by = ?
                   AND q.status = 'active'
                 GROUP BY c.id, c.name, COALESCE(q.difficulty, 'medium')
                 ORDER BY c.name ASC`,
                [teacherId]
            ),
        ]);
        const qs = quizStats[0] || {};
        const qn = questionStats[0] || {};
        const at = attemptStats[0] || {};
        const totalQuestions = Number(qn.total || 0);
        const difficultyBreakdown = (difficultyDistribution || []).map((row) => {
            const count = Number(row.questionCount || 0);
            return {
                difficulty: row.difficulty || 'medium',
                count,
                percentage: totalQuestions ? Math.round((count / totalQuestions) * 1000) / 10 : 0,
            };
        });
        const categoryMap = new Map();
        (categoryDifficultyDistribution || []).forEach((row) => {
            const categoryId = String(row.categoryId);
            const count = Number(row.questionCount || 0);
            if (!categoryMap.has(categoryId)) {
                categoryMap.set(categoryId, {
                    categoryId: row.categoryId,
                    label: row.categoryName || 'Không phân loại',
                    totalQuestions: 0,
                    difficultyDistribution: [],
                });
            }

            const category = categoryMap.get(categoryId);
            category.totalQuestions += count;
            category.difficultyDistribution.push({
                difficulty: row.difficulty || 'medium',
                count,
            });
        });
        const categoryBreakdown = Array.from(categoryMap.values()).map((category) => ({
            ...category,
            difficultyDistribution: category.difficultyDistribution.map((item) => ({
                ...item,
                percentage: category.totalQuestions ? Math.round((item.count / category.totalQuestions) * 1000) / 10 : 0,
            })),
        }));
        res.json({
            success: true,
            stats: {
                quizzes: Number(qs.total||0),
                published: Number(qs.published||0),
                drafts: Number(qs.draft||0),
                questions: totalQuestions,
                attempts: Number(at.total||0),
                avgScore: Number(at.avgScore||0),
                students: Number(at.uniqueStudents||0),
                questionAnalysis: {
                    totalQuestions,
                    difficultyDistribution: difficultyBreakdown,
                    categories: categoryBreakdown,
                },
            },
            recentQuizzes: recentQuizzes,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};

// ─── Teacher Subscription / AI Credits ─────────────────────────
exports.getMySubscription = async (req, res, next) => {
    try {
        const subscription = await subscriptionService.getTeacherSubscription(req.user.id);
        res.json({ success: true, subscription });
    } catch (error) { next(error); }
};

exports.getSubscriptionPlans = async (req, res, next) => {
    try {
        const plans = await subscriptionService.getSubscriptionPlans();
        res.json({ success: true, plans, data: plans });
    } catch (error) { next(error); }
};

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

// ─── Reports ────────────────────────────────────────
function mapSecurityAttempt(row) {
    const counts = {
        tab_switch_count: row.tab_switch_count,
        copy_count: row.copy_count,
        right_click_count: row.right_click_count,
        fullscreen_exits: row.fullscreen_exits,
    };
    const violationLevel = calculateViolationLevel(counts);

    return {
        attemptId: row.attempt_id,
        studentId: row.student_id,
        studentName: row.student_name,
        studentEmail: row.student_email,
        score: Number(row.score || 0),
        correctAnswers: Number(row.correct_answers || 0),
        totalQuestions: Number(row.total_questions || 0),
        result: row.result,
        submittedAt: row.submitted_at,
        timeSpent: Number(row.time_taken_seconds || 0),
        tabSwitchCount: Number(row.tab_switch_count || 0),
        copyCount: Number(row.copy_count || 0),
        rightClickCount: Number(row.right_click_count || 0),
        fullscreenExits: Number(row.fullscreen_exits || 0),
        violationLevel,
        storedViolationLevel: row.violation_level || 'none',
        isAutoSubmitted: Boolean(row.is_auto_submitted),
        securitySummary: buildSecuritySummary(counts, violationLevel),
    };
}

function buildSecurityReportSummary(attempts) {
    const totals = attempts.reduce((acc, attempt) => {
        acc.tab_switch_count += attempt.tabSwitchCount;
        acc.copy_count += attempt.copyCount;
        acc.right_click_count += attempt.rightClickCount;
        acc.fullscreen_exits += attempt.fullscreenExits;
        acc[`${attempt.violationLevel}Count`] = (acc[`${attempt.violationLevel}Count`] || 0) + 1;
        if (attempt.violationLevel !== 'none') acc.attemptsWithViolations += 1;
        if (attempt.isAutoSubmitted) acc.autoSubmittedCount += 1;
        return acc;
    }, {
        tab_switch_count: 0,
        copy_count: 0,
        right_click_count: 0,
        fullscreen_exits: 0,
        noneCount: 0,
        lowCount: 0,
        mediumCount: 0,
        highCount: 0,
        attemptsWithViolations: 0,
        autoSubmittedCount: 0,
    });

    return {
        totalAttempts: attempts.length,
        attemptsWithViolations: totals.attemptsWithViolations,
        noneCount: totals.noneCount,
        lowCount: totals.lowCount,
        mediumCount: totals.mediumCount,
        highCount: totals.highCount,
        autoSubmittedCount: totals.autoSubmittedCount,
        averageTabSwitches: attempts.length ? Math.round((totals.tab_switch_count / attempts.length) * 10) / 10 : 0,
        averageCopyEvents: attempts.length ? Math.round((totals.copy_count / attempts.length) * 10) / 10 : 0,
        mostCommonViolation: getMostCommonViolation(totals),
        totals: {
            tabSwitchCount: totals.tab_switch_count,
            copyCount: totals.copy_count,
            rightClickCount: totals.right_click_count,
            fullscreenExits: totals.fullscreen_exits,
        },
    };
}

function roundOneDecimal(value) {
    return Math.round((Number(value) || 0) * 10) / 10;
}

function percentChange(current, previous) {
    const currentValue = Number(current) || 0;
    const previousValue = Number(previous) || 0;
    if (previousValue === 0) return currentValue === 0 ? 0 : 100;
    return roundOneDecimal(((currentValue - previousValue) / Math.abs(previousValue)) * 100);
}

function pointChange(current, previous) {
    return roundOneDecimal((Number(current) || 0) - (Number(previous) || 0));
}

exports.getReports = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [rows] = await db.query(`
            SELECT q.id, q.title, q.status,
                   COALESCE(qs.show_explanation, TRUE) AS show_explanation,
                   COALESCE(qs.show_result_after, 'immediately') AS show_result_after,
                   CASE
                       WHEN COALESCE(qs.show_explanation, TRUE) = TRUE
                        AND (
                            COALESCE(qs.show_result_after, 'immediately') = 'immediately'
                            OR (qs.show_result_after = 'after_close' AND qs.close_at IS NOT NULL AND qs.close_at <= NOW())
                        )
                       THEN TRUE ELSE FALSE
                   END AS results_released,
                   COUNT(a.id) AS total_attempts,
                   COUNT(DISTINCT a.user_id) AS unique_students,
                   COALESCE(ROUND(AVG(a.score), 1), 0) AS average_score,
                   SUM(CASE WHEN a.result = 'passed' THEN 1 ELSE 0 END) AS passed_attempts
            FROM quizzes q
            LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
            LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'submitted'
            WHERE q.created_by = ?
            GROUP BY q.id
            ORDER BY q.created_at DESC
        `, [teacherId]);

        const [trendRows] = await db.query(`
            SELECT
                COUNT(CASE
                    WHEN a.submitted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.submitted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                    THEN a.id END
                ) AS current_attempts,
                COUNT(CASE
                    WHEN a.submitted_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.submitted_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                    THEN a.id END
                ) AS previous_attempts,
                COUNT(DISTINCT CASE
                    WHEN a.submitted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.submitted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                    THEN a.user_id END
                ) AS current_students,
                COUNT(DISTINCT CASE
                    WHEN a.submitted_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.submitted_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                    THEN a.user_id END
                ) AS previous_students,
                COALESCE(ROUND(AVG(CASE
                    WHEN a.submitted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.submitted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                    THEN a.score END
                ), 1), 0) AS current_average_score,
                COALESCE(ROUND(AVG(CASE
                    WHEN a.submitted_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.submitted_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                    THEN a.score END
                ), 1), 0) AS previous_average_score,
                SUM(CASE
                    WHEN a.submitted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.submitted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.result = 'passed'
                    THEN 1 ELSE 0 END
                ) AS current_passed_attempts,
                SUM(CASE
                    WHEN a.submitted_at >= DATE_SUB(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)
                     AND a.submitted_at < DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                     AND a.result = 'passed'
                    THEN 1 ELSE 0 END
                ) AS previous_passed_attempts
            FROM quizzes q
            LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'submitted'
            WHERE q.created_by = ?
        `, [teacherId]);
        const trend = trendRows[0] || {};
        const currentAttempts = Number(trend.current_attempts || 0);
        const previousAttempts = Number(trend.previous_attempts || 0);
        const currentPassRate = currentAttempts
            ? roundOneDecimal((Number(trend.current_passed_attempts || 0) / currentAttempts) * 100)
            : 0;
        const previousPassRate = previousAttempts
            ? roundOneDecimal((Number(trend.previous_passed_attempts || 0) / previousAttempts) * 100)
            : 0;

        res.json({
            success: true,
            data: rows,
            summary: {
                trends: {
                    studentsCount: percentChange(trend.current_students, trend.previous_students),
                    attemptsCount: percentChange(currentAttempts, previousAttempts),
                    averageScore: pointChange(trend.current_average_score, trend.previous_average_score),
                    passRate: pointChange(currentPassRate, previousPassRate),
                },
                trendLabels: {
                    studentsCount: 'vs tháng trước',
                    attemptsCount: 'vs tháng trước',
                    averageScore: 'vs tháng trước',
                    passRate: 'vs tháng trước',
                },
                currentMonth: {
                    studentsCount: Number(trend.current_students || 0),
                    attemptsCount: currentAttempts,
                    averageScore: Number(trend.current_average_score || 0),
                    passRate: currentPassRate,
                },
                previousMonth: {
                    studentsCount: Number(trend.previous_students || 0),
                    attemptsCount: previousAttempts,
                    averageScore: Number(trend.previous_average_score || 0),
                    passRate: previousPassRate,
                },
            },
        });
    } catch (error) { next(error); }
};

exports.exportQuizReport = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = Number(req.params.id);

        if (!quizId) {
            return res.status(400).json({ message: 'Ma quiz khong hop le.' });
        }

        const [quizRows] = await db.query(
            `SELECT id, title
             FROM quizzes
             WHERE id = ? AND created_by = ?
             LIMIT 1`,
            [quizId, teacherId]
        );
        if (!quizRows.length) {
            return res.status(404).json({ message: 'Khong tim thay bai thi.' });
        }

        await subscriptionPolicy.assertCanExportReport(teacherId);

        const [attemptRows] = await db.query(
            `SELECT a.id AS attempt_id, u.name AS student_name, u.email AS student_email,
                    a.score, a.correct_answers, a.total_questions, a.time_taken_seconds,
                    a.result, a.submitted_at
             FROM quiz_attempts a
             JOIN users u ON u.id = a.user_id
             WHERE a.quiz_id = ? AND a.status = 'submitted'
             ORDER BY a.submitted_at DESC, a.id DESC`,
            [quizId]
        );

        const escapeCsv = (value) => {
            const text = String(value ?? '');
            return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        };
        const header = [
            'attempt_id',
            'student_name',
            'student_email',
            'score',
            'correct_answers',
            'total_questions',
            'time_taken_seconds',
            'result',
            'submitted_at',
        ];
        const rows = attemptRows.map((attempt) => header.map((key) => escapeCsv(attempt[key])).join(','));
        const csv = [header.join(','), ...rows].join('\r\n');
        const filename = `quiz-${quizId}-report.csv`;

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        return res.send(csv);
    } catch (error) {
        next(error);
    }
};

exports.getQuizAttempts = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;

        const [quiz] = await db.query('SELECT id FROM quizzes WHERE id = ? AND created_by = ?', [quizId, teacherId]);
        if (!quiz.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const [attempts] = await db.query(`
            SELECT a.id, u.name, u.email, a.score, a.correct_answers, a.total_questions,
                   a.time_taken_seconds, a.result, a.submitted_at,
                   COALESCE(es.tab_switch_count, 0) AS tab_switch_count,
                   COALESCE(es.copy_count, 0) AS copy_count,
                   COALESCE(es.right_click_count, 0) AS right_click_count,
                   COALESCE(es.fullscreen_exits, 0) AS fullscreen_exits,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, 0) AS is_auto_submitted
            FROM quiz_attempts a
            JOIN users u ON u.id = a.user_id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE a.quiz_id = ? AND a.status = 'submitted'
            ORDER BY a.submitted_at DESC
        `, [quizId]);
        res.json({ success: true, data: attempts });
    } catch (error) { next(error); }
};

exports.invalidateQuizAttempt = async (req, res, next) => {
    let connection;
    let transactionOpen = false;

    try {
        const teacherId = Number(req.user.id);
        const quizId = Number(req.params.quizId);
        const attemptId = Number(req.params.attemptId);
        const reason = String(req.body?.reason || '').trim();

        if (!Number.isInteger(quizId) || quizId <= 0 || !Number.isInteger(attemptId) || attemptId <= 0) {
            return res.status(400).json({ message: 'Ma bai thi hoac luot thi khong hop le.' });
        }
        if (!reason || reason.length > 500) {
            return res.status(400).json({
                code: 'INVALIDATION_REASON_REQUIRED',
                message: 'Ly do vo hieu hoa phai co tu 1 den 500 ky tu.',
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionOpen = true;

        const [attemptRows] = await connection.query(
            `SELECT a.id, a.quiz_id, a.user_id, a.status
             FROM quiz_attempts a
             JOIN quizzes q ON q.id = a.quiz_id
             WHERE a.id = ? AND a.quiz_id = ? AND q.created_by = ?
             LIMIT 1
             FOR UPDATE`,
            [attemptId, quizId, teacherId]
        );
        if (!attemptRows.length) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(404).json({ message: 'Khong tim thay luot thi thuoc bai thi nay.' });
        }

        const attempt = attemptRows[0];
        if (!attemptStateService.canTransition(
            attempt.status,
            attemptStateService.ATTEMPT_STATUS.INVALIDATED
        )) {
            await connection.rollback();
            transactionOpen = false;
            return res.status(409).json({
                code: 'INVALID_ATTEMPT_TRANSITION',
                message: `Khong the vo hieu hoa luot thi dang o trang thai ${attempt.status}.`,
            });
        }

        const invalidatedAttempt = await attemptStateService.markInvalidated(connection, attempt, {
            actorId: teacherId,
            reason,
        });

        await connection.query(
            `UPDATE quiz_participants qp
             SET qp.status = CASE
                    WHEN EXISTS (
                        SELECT 1 FROM quiz_attempts submitted_attempt
                        WHERE submitted_attempt.quiz_id = qp.quiz_id
                          AND submitted_attempt.user_id = qp.student_id
                          AND submitted_attempt.status = 'submitted'
                    ) THEN 'submitted'
                    WHEN EXISTS (
                        SELECT 1 FROM quiz_attempts active_attempt
                        WHERE active_attempt.quiz_id = qp.quiz_id
                          AND active_attempt.user_id = qp.student_id
                          AND active_attempt.status = 'in_progress'
                    ) THEN 'in_progress'
                    ELSE 'joined'
                 END,
                 qp.updated_at = CURRENT_TIMESTAMP
             WHERE qp.quiz_id = ? AND qp.student_id = ?`,
            [attempt.quiz_id, attempt.user_id]
        );

        await connection.commit();
        transactionOpen = false;

        return res.json({
            success: true,
            attemptId: invalidatedAttempt.id,
            previousStatus: attempt.status,
            status: invalidatedAttempt.status,
            invalidatedBy: teacherId,
            invalidationReason: invalidatedAttempt.invalidation_reason,
        });
    } catch (error) {
        if (connection && transactionOpen) await connection.rollback();
        if (error.statusCode && error.code) {
            return res.status(error.statusCode).json({ code: error.code, message: error.message });
        }
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.getQuizQuestionStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;

        const [quiz] = await db.query('SELECT id FROM quizzes WHERE id = ? AND created_by = ?', [quizId, teacherId]);
        if (!quiz.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const [rows] = await db.query(`
            SELECT q.id, q.content, q.difficulty, qq.order_number,
                   COUNT(aa.id) AS answered_count,
                   SUM(CASE WHEN aa.is_correct = TRUE THEN 1 ELSE 0 END) AS correct_count,
                   SUM(CASE WHEN aa.is_correct = FALSE THEN 1 ELSE 0 END) AS wrong_count
            FROM quiz_questions qq
            JOIN questions q ON q.id = qq.question_id
            LEFT JOIN quiz_attempts qa ON qa.quiz_id = qq.quiz_id AND qa.status = 'submitted'
            LEFT JOIN attempt_answers aa ON aa.attempt_id = qa.id AND aa.question_id = q.id
            WHERE qq.quiz_id = ?
            GROUP BY q.id, q.content, q.difficulty, qq.order_number
            ORDER BY wrong_count DESC, answered_count DESC, qq.order_number ASC
            LIMIT 12
        `, [quizId]);

        res.json({
            success: true,
            data: rows.map((row) => {
                const answered = Number(row.answered_count || 0);
                const wrong = Number(row.wrong_count || 0);
                return {
                    ...row,
                    answered_count: answered,
                    correct_count: Number(row.correct_count || 0),
                    wrong_count: wrong,
                    wrong_rate: answered > 0 ? Math.round((wrong / answered) * 100) : 0,
                };
    }),
});

    } catch (error) { next(error); }
};

// ─── Profile ────────────────────────────────────────
exports.getQuizSecurityReport = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.quizId;

        const [quizRows] = await db.query(
            'SELECT id, title, status FROM quizzes WHERE id = ? AND created_by = ? LIMIT 1',
            [quizId, teacherId]
        );
        if (!quizRows.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const [rows] = await db.query(`
            SELECT a.id AS attempt_id,
                   a.user_id AS student_id,
                   u.name AS student_name,
                   u.email AS student_email,
                   a.score,
                   a.correct_answers,
                   a.total_questions,
                   a.time_taken_seconds,
                   a.result,
                   a.submitted_at,
                   COALESCE(es.tab_switch_count, 0) AS tab_switch_count,
                   COALESCE(es.copy_count, 0) AS copy_count,
                   COALESCE(es.right_click_count, 0) AS right_click_count,
                   COALESCE(es.fullscreen_exits, 0) AS fullscreen_exits,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, 0) AS is_auto_submitted
            FROM quiz_attempts a
            JOIN users u ON u.id = a.user_id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE a.quiz_id = ? AND a.status = 'submitted'
            ORDER BY FIELD(COALESCE(es.violation_level, 'none'), 'high', 'medium', 'low', 'none'),
                     a.submitted_at DESC
        `, [quizId]);

        const attempts = rows.map(mapSecurityAttempt);

        res.json({
            success: true,
            quiz: quizRows[0],
            summary: buildSecurityReportSummary(attempts),
            attempts,
        });
    } catch (error) {
        next(error);
    }
};

exports.getQuizSecurityEvents = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { quizId, attemptId } = req.params;

        const [rows] = await db.query(`
            SELECT a.id AS attempt_id,
                   a.user_id AS student_id,
                   u.name AS student_name,
                   u.email AS student_email,
                   q.id AS quiz_id,
                   q.title AS quiz_title,
                   a.score,
                   a.result,
                   a.submitted_at,
                   COALESCE(es.tab_switch_count, 0) AS tab_switch_count,
                   COALESCE(es.copy_count, 0) AS copy_count,
                   COALESCE(es.right_click_count, 0) AS right_click_count,
                   COALESCE(es.fullscreen_exits, 0) AS fullscreen_exits,
                   COALESCE(es.violation_level, 'none') AS violation_level,
                   COALESCE(es.is_auto_submitted, 0) AS is_auto_submitted,
                   es.log_data
            FROM quiz_attempts a
            JOIN quizzes q ON q.id = a.quiz_id
            JOIN users u ON u.id = a.user_id
            LEFT JOIN exam_sessions es ON es.attempt_id = a.id
            WHERE q.id = ? AND a.id = ? AND q.created_by = ?
            LIMIT 1
        `, [quizId, attemptId, teacherId]);

        if (!rows.length) return res.status(404).json({ message: 'Không tìm thấy phiên thi.' });

        const row = rows[0];
        const counts = {
            tab_switch_count: row.tab_switch_count,
            copy_count: row.copy_count,
            right_click_count: row.right_click_count,
            fullscreen_exits: row.fullscreen_exits,
        };
        const violationLevel = calculateViolationLevel(counts);
        const events = parseSecurityLog(row.log_data).map((event, index) => ({
            id: index + 1,
            eventType: event.eventType || event.type || 'unknown',
            eventTime: event.eventTime || event.createdAt || null,
            metadata: event.metadata || {},
        }));

        res.json({
            success: true,
            attempt: {
                attemptId: row.attempt_id,
                quizId: row.quiz_id,
                quizTitle: row.quiz_title,
                studentId: row.student_id,
                studentName: row.student_name,
                studentEmail: row.student_email,
                score: Number(row.score || 0),
                result: row.result,
                submittedAt: row.submitted_at,
                isAutoSubmitted: Boolean(row.is_auto_submitted),
                violationLevel,
                securitySummary: buildSecuritySummary(counts, violationLevel),
            },
            events,
        });
    } catch (error) {
        next(error);
    }
};

exports.getProfile = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const profile = await getTeacherProfileData(teacherId, req.user, req);
        res.json({ success: true, data: profile });
    } catch (error) { next(error); }
};

exports.uploadAvatar = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const contentType = req.headers['content-type'] || '';
        const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[1]
            || contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[2];

        if (!boundary) {
            return res.status(400).json({ message: 'Thiếu multipart boundary.' });
        }

        const body = await readRequestBody(req, MAX_AVATAR_SIZE + 1024 * 128);
        const { file } = parseMultipartBody(body, boundary);

        if (!file || file.fieldName !== 'avatar') {
            return res.status(400).json({ message: 'Vui lòng chọn ảnh đại diện.' });
        }

        if (!allowedAvatarTypes[file.mimeType]) {
            return res.status(400).json({ message: 'Chỉ hỗ trợ JPG, PNG hoặc WebP.' });
        }

        if (file.buffer.length > MAX_AVATAR_SIZE) {
            return res.status(413).json({ message: 'Dung lượng ảnh tối đa là 2MB.' });
        }

        const filename = `teacher-${teacherId}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${allowedAvatarTypes[file.mimeType]}`;
        const { publicPath } = await writeAvatarFile(filename, file.buffer);
        await db.query('UPDATE users SET avatar = ? WHERE id = ?', [publicPath, teacherId]);

        const profile = await getTeacherProfileData(teacherId, req.user, req);
        res.json({
            success: true,
            message: 'Cập nhật ảnh đại diện thành công.',
            avatarUrl: getPublicAvatarUrl(req, publicPath),
            data: profile,
            profile,
        });
    } catch (error) {
        next(error);
    }
};

exports.updateProfile = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { error, value } = teacherProfileSchema.validate(req.body || {}, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            return res.status(400).json({ message: error.details[0].message });
        }

        const { name, phone, bio, password, newPassword } = value;
        let hashedPassword = null;

        if (newPassword) {
            if (!password) {
                return res.status(400).json({ message: 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.' });
            }

            const [user] = await db.query('SELECT password, provider FROM users WHERE id = ? LIMIT 1', [teacherId]);
            if (!user[0]?.password || user[0]?.provider === 'google') {
                return res.status(403).json({ message: 'Tai khoan chua thiet lap mat khau local. Vui long dung lien ket dat lai mat khau mot lan.' });
            }
            if (user[0]?.password) {
                const isMatch = await bcrypt.compare(password, user[0].password);
                if (!isMatch) return res.status(400).json({ message: 'Mật khẩu cũ không đúng.' });
            }
            hashedPassword = await bcrypt.hash(newPassword, 10);
        }

        await db.query(`UPDATE users SET name = ? WHERE id = ?`, [name, teacherId]);

        await db.query(`
            INSERT INTO teacher_profiles (user_id, phone, bio) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE phone = VALUES(phone), bio = VALUES(bio)
        `, [teacherId, phone || null, bio || null]);

        if (hashedPassword) {
            await db.query(
                'UPDATE users SET password = ?, token_version = token_version + 1 WHERE id = ?',
                [hashedPassword, teacherId]
            );
            await authSessionService.revokeUserSessions(teacherId);
        }

        const profile = await getTeacherProfileData(teacherId, req.user, req);
        res.json({ success: true, message: 'Cập nhật hồ sơ thành công.', data: profile, profile });
    } catch (error) { next(error); }
};
