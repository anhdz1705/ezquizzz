const db = require('../db');
const Joi = require('joi');
const bcrypt = require('bcryptjs');
const { safeNotifyStudents } = require('../utils/notifications');
const aiQuestionService = require('../services/aiQuestionService');
const { validateGeneratedQuestions } = require('../utils/aiQuestionValidator');
const {
    buildSecuritySummary,
    calculateViolationLevel,
    getMostCommonViolation,
    parseSecurityLog,
} = require('../utils/antiCheatUtils');

const TEACHER_DEFAULT_PASSWORD = 'Teacher@123';

function slugify(value = '') {
    const slug = String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);

    return slug || `category-${Date.now()}`;
}

async function ensureTeacherCanUseCategory(teacherId, categoryId) {
    const [rows] = await db.query(
        `SELECT id FROM quiz_categories
         WHERE id = ?
           AND is_active = TRUE
           AND (scope = 'system' OR (scope = 'teacher' AND created_by = ?))
         LIMIT 1`,
        [categoryId, teacherId]
    );

    return rows.length > 0;
}

async function ensureTeacherQuestions(teacherId, questionIds = []) {
    if (!questionIds.length) return true;
    const [rows] = await db.query(
        `SELECT COUNT(*) AS total
         FROM questions
         WHERE created_by = ?
           AND status = 'active'
           AND id IN (?)`,
        [teacherId, questionIds]
    );

    return Number(rows[0]?.total || 0) === questionIds.length;
}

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
        await db.query(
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
    } catch (error) {
        if (error.code !== 'ER_NO_SUCH_TABLE') {
            console.warn('AI question generation log skipped:', error.message);
        }
    }
}

async function getTeacherProfileData(teacherId, fallback = {}) {
    const [rows] = await db.query(`
        SELECT u.id, u.name, u.email, u.avatar, u.password,
               p.phone, p.bio, p.institution, p.department, p.title, p.employee_id
        FROM users u
        LEFT JOIN teacher_profiles p ON p.user_id = u.id
        WHERE u.id = ?
    `, [teacherId]);

    const row = rows[0] || {
        id: teacherId,
        name: fallback.name,
        email: fallback.email,
        avatar: fallback.avatar || null,
        password: null,
    };
    const isDefaultPassword = row.password
        ? await bcrypt.compare(TEACHER_DEFAULT_PASSWORD, row.password)
        : false;
    const profile = { ...row };
    delete profile.password;
    return { ...profile, isDefaultPassword };
}

// ─── Dashboard Stats ────────────────────────────────
exports.getDashboardStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [[quizStats], [questionStats], [attemptStats], [recentQuizzes]] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total, SUM(status='published') AS published, SUM(status='draft') AS draft FROM quizzes WHERE created_by = ?`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total FROM questions WHERE created_by = ? AND status = 'active'`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(a.score),1),0) AS avgScore, COUNT(DISTINCT a.user_id) AS uniqueStudents FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE q.created_by = ? AND a.status = 'submitted'`, [teacherId]),
            db.query(`SELECT q.id, q.title, q.status, q.difficulty, q.question_count, q.created_at, c.name AS categoryName, (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts, (SELECT COALESCE(ROUND(AVG(qa.score),1),0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS avgScore FROM quizzes q JOIN quiz_categories c ON c.id = q.category_id WHERE q.created_by = ? ORDER BY q.updated_at DESC LIMIT 5`, [teacherId]),
        ]);
        const qs = quizStats[0] || {};
        const qn = questionStats[0] || {};
        const at = attemptStats[0] || {};
        res.json({
            success: true,
            stats: { quizzes: Number(qs.total||0), published: Number(qs.published||0), drafts: Number(qs.draft||0), questions: Number(qn.total||0), attempts: Number(at.total||0), avgScore: Number(at.avgScore||0), students: Number(at.uniqueStudents||0) },
            recentQuizzes: recentQuizzes,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};

// ─── Categories ─────────────────────────────────────
exports.getCategories = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [rows] = await db.query(
            `SELECT id, slug, name, description, color, icon, scope, created_by AS createdBy,
                    CASE WHEN scope = 'teacher' THEN TRUE ELSE FALSE END AS isPersonal
             FROM quiz_categories
             WHERE is_active = TRUE
               AND (scope = 'system' OR (scope = 'teacher' AND created_by = ?))
             ORDER BY FIELD(scope, 'system', 'teacher'), sort_order ASC, name ASC`,
            [teacherId]
        );
        res.json({ success: true, data: rows });
    } catch (error) { next(error); }
};

exports.createCategory = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { name, description, icon, color = '#059669' } = req.body || {};

        if (!name?.trim()) {
            return res.status(400).json({ message: 'Tên danh mục không được để trống.' });
        }

        const baseSlug = slugify(name);
        let slug = `teacher-${teacherId}-${baseSlug}`;
        const [duplicated] = await db.query('SELECT id FROM quiz_categories WHERE slug = ? LIMIT 1', [slug]);
        if (duplicated.length) slug = `teacher-${teacherId}-${baseSlug}-${Date.now()}`;

        const [result] = await db.query(
            `INSERT INTO quiz_categories (slug, name, description, icon, color, scope, created_by, is_active)
             VALUES (?, ?, ?, ?, ?, 'teacher', ?, TRUE)`,
            [
                slug,
                name.trim(),
                description?.trim() || null,
                icon?.trim() || null,
                color || '#059669',
                teacherId,
            ]
        );

        const [rows] = await db.query(
            `SELECT id, slug, name, description, color, icon, scope, created_by AS createdBy,
                    TRUE AS isPersonal
             FROM quiz_categories
             WHERE id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            success: true,
            message: 'Đã tạo danh mục cá nhân.',
            data: rows[0],
        });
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

        const result = await aiQuestionService.generateQuestionsWithAI({
            ...value,
            teacherId,
        });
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
        const drafts = result.questions;
        res.json({
            success: true,
            message: result.warning || `Đã sinh ${drafts.length} câu hỏi nháp.`,
            provider: result.provider,
            warning: result.warning,
            questions: drafts,
            data: drafts,
            meta: {
                requestedCount: value.questionCount,
                generatedCount: drafts.length,
                model: result.model,
            },
        });
    } catch (error) { next(error); }
};

// ─── Questions CRUD ─────────────────────────────────
exports.getQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { search = '', category = 'all', difficulty = 'all', status = 'active' } = req.query;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const offset = (page - 1) * limit;
        const conds = ['q.created_by = ?'];
        const vals = [teacherId];

        if (status && status !== 'all') { conds.push('q.status = ?'); vals.push(status); }
        if (search.trim()) { const kw = `%${search.trim()}%`; conds.push('q.content LIKE ?'); vals.push(kw); }
        if (category && category !== 'all') { conds.push('q.category_id = ?'); vals.push(category); }
        if (difficulty && difficulty !== 'all') { conds.push('q.difficulty = ?'); vals.push(difficulty); }

        const where = conds.join(' AND ');
        const [[countRow], [rows]] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total FROM questions q WHERE ${where}`, vals),
            db.query(`SELECT q.id, q.content, q.category_id, c.name AS categoryName, c.color AS categoryColor, q.topic, q.difficulty, q.explanation, q.status, q.created_at, (SELECT COUNT(*) FROM question_options WHERE question_id = q.id) AS optionCount, (SELECT COUNT(*) FROM question_options WHERE question_id = q.id AND is_correct = TRUE) AS correctCount FROM questions q JOIN quiz_categories c ON c.id = q.category_id WHERE ${where} ORDER BY q.created_at DESC LIMIT ? OFFSET ?`, [...vals, limit, offset]),
        ]);
        const total = Number(countRow[0]?.total || 0);
        res.json({ success: true, data: rows, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
    } catch (error) { next(error); }
};

exports.getQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [qRows] = await db.query(`SELECT q.*, c.name AS categoryName FROM questions q JOIN quiz_categories c ON c.id = q.category_id WHERE q.id = ? AND q.created_by = ?`, [req.params.id, teacherId]);
        if (!qRows.length) return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        const [options] = await db.query(`SELECT id, option_text, is_correct, sort_order FROM question_options WHERE question_id = ? ORDER BY sort_order ASC`, [req.params.id]);
        res.json({ success: true, data: { ...qRows[0], options } });
    } catch (error) { next(error); }
};

exports.createQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { content, category_id, topic, difficulty, explanation, options } = req.body;
        if (!content?.trim()) return res.status(400).json({ message: 'Nội dung câu hỏi không được để trống.' });
        if (!category_id) return res.status(400).json({ message: 'Vui lòng chọn danh mục.' });
        if (!await ensureTeacherCanUseCategory(teacherId, category_id)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }
        if (!options || options.length < 2) return res.status(400).json({ message: 'Cần ít nhất 2 đáp án.' });
        const hasCorrect = options.some(o => o.is_correct);
        if (!hasCorrect) return res.status(400).json({ message: 'Phải có ít nhất 1 đáp án đúng.' });

        const [result] = await db.query(`INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by) VALUES (?, ?, ?, ?, ?, ?)`, [content.trim(), category_id, topic?.trim() || null, difficulty || 'medium', explanation?.trim() || null, teacherId]);
        const questionId = result.insertId;

        for (let i = 0; i < options.length; i++) {
            await db.query(`INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?)`, [questionId, options[i].option_text, options[i].is_correct ? 1 : 0, i + 1]);
        }
        res.status(201).json({ success: true, message: 'Tạo câu hỏi thành công.', questionId });
    } catch (error) { next(error); }
};

exports.bulkCreateQuestions = async (req, res, next) => {
    const teacherId = req.user.id;
    let connection;

    try {
        const categoryId = Number(req.body.categoryId ?? req.body.category_id);
        if (!categoryId) return res.status(400).json({ message: 'Vui lòng chọn danh mục.' });
        if (!await ensureTeacherCanUseCategory(teacherId, categoryId)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        const maxCount = aiQuestionService.getMaxQuestionCount();
        const questions = validateGeneratedQuestions(req.body.questions || [], maxCount, { maxCount });
        connection = await db.getConnection();
        await connection.beginTransaction();

        const questionIds = [];
        for (const question of questions) {
            const [result] = await connection.query(
                `INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    question.questionText,
                    categoryId,
                    compactText(req.body.topic || question.topic || ''),
                    question.difficulty || 'medium',
                    question.explanation || null,
                    teacherId,
                ]
            );

            const questionId = result.insertId;
            questionIds.push(questionId);

            for (let i = 0; i < question.options.length; i += 1) {
                await connection.query(
                    `INSERT INTO question_options (question_id, option_text, is_correct, sort_order)
                     VALUES (?, ?, ?, ?)`,
                    [
                        questionId,
                        question.options[i].optionText,
                        question.options[i].isCorrect ? 1 : 0,
                        i + 1,
                    ]
                );
            }
        }

        await connection.commit();
        res.status(201).json({
            success: true,
            message: `Đã lưu ${questionIds.length} câu hỏi vào ngân hàng.`,
            createdCount: questionIds.length,
            questionIds,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.updateQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { content, category_id, topic, difficulty, explanation, options } = req.body;
        const [existing] = await db.query(`SELECT id FROM questions WHERE id = ? AND created_by = ?`, [req.params.id, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        if (category_id && !await ensureTeacherCanUseCategory(teacherId, category_id)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        await db.query(`UPDATE questions SET content = ?, category_id = ?, topic = ?, difficulty = ?, explanation = ? WHERE id = ?`, [content?.trim(), category_id, topic?.trim() || null, difficulty || 'medium', explanation?.trim() || null, req.params.id]);

        if (options && options.length >= 2) {
            await db.query(`DELETE FROM question_options WHERE question_id = ?`, [req.params.id]);
            for (let i = 0; i < options.length; i++) {
                await db.query(`INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?)`, [req.params.id, options[i].option_text, options[i].is_correct ? 1 : 0, i + 1]);
            }
        }
        res.json({ success: true, message: 'Cập nhật câu hỏi thành công.' });
    } catch (error) { next(error); }
};

exports.deleteQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [existing] = await db.query(`SELECT id FROM questions WHERE id = ? AND created_by = ?`, [req.params.id, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        await db.query(`UPDATE questions SET status = 'inactive' WHERE id = ?`, [req.params.id]);
        res.json({ success: true, message: 'Đã xóa câu hỏi.' });
    } catch (error) { next(error); }
};

// ─── Quizzes CRUD ───────────────────────────────────
exports.getQuizzes = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const offset = (page - 1) * limit;

        const [[countRow], [rows]] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total FROM quizzes WHERE created_by = ?`, [teacherId]),
            db.query(`
                SELECT q.id, q.title, q.category_id, c.name AS categoryName, q.difficulty, 
                       q.question_count, q.duration, q.status, q.created_at,
                       (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts
                FROM quizzes q 
                JOIN quiz_categories c ON c.id = q.category_id 
                WHERE q.created_by = ? 
                ORDER BY q.created_at DESC 
                LIMIT ? OFFSET ?
            `, [teacherId, limit, offset]),
        ]);
        const total = Number(countRow[0]?.total || 0);
        res.json({ success: true, data: rows, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
    } catch (error) { next(error); }
};

exports.getQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const [qRows] = await db.query(`SELECT q.*, c.name AS categoryName FROM quizzes q JOIN quiz_categories c ON c.id = q.category_id WHERE q.id = ? AND q.created_by = ?`, [quizId, teacherId]);
        if (!qRows.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        
        const [settings] = await db.query(`SELECT * FROM quiz_settings WHERE quiz_id = ?`, [quizId]);
        const [questions] = await db.query(`
            SELECT q.id, q.content, q.difficulty, qq.order_number, qq.score 
            FROM quiz_questions qq 
            JOIN questions q ON q.id = qq.question_id 
            WHERE qq.quiz_id = ? 
            ORDER BY qq.order_number ASC
        `, [quizId]);

        res.json({ success: true, data: { ...qRows[0], settings: settings[0] || {}, questions } });
    } catch (error) { next(error); }
};

exports.createQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { title, description, category_id, difficulty, duration, passing_score, status, settings } = req.body;
        
        if (!title?.trim()) return res.status(400).json({ message: 'Tên bài thi không được để trống.' });
        if (!category_id) return res.status(400).json({ message: 'Vui lòng chọn danh mục.' });
        if (!await ensureTeacherCanUseCategory(teacherId, category_id)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        const [result] = await db.query(`
            INSERT INTO quizzes (title, description, category_id, difficulty, duration, passing_score, status, created_by) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [title.trim(), description?.trim() || null, category_id, difficulty || 'medium', duration || 20, passing_score || 60, status || 'draft', teacherId]);
        
        const quizId = result.insertId;

        // Save settings
        const {
            shuffle_questions = false,
            shuffle_options = false,
            max_attempts = 0,
            show_explanation = true,
            anti_cheat_enabled = false,
            max_tab_switches = 5,
            fullscreen_mode = false,
        } = settings || {};
        await db.query(`
            INSERT INTO quiz_settings (
                quiz_id, shuffle_questions, shuffle_options, max_attempts, show_explanation,
                anti_cheat_enabled, max_tab_switches, fullscreen_mode
            ) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            quizId,
            shuffle_questions ? 1 : 0,
            shuffle_options ? 1 : 0,
            max_attempts,
            show_explanation ? 1 : 0,
            anti_cheat_enabled ? 1 : 0,
            Number(max_tab_switches) || 5,
            fullscreen_mode ? 1 : 0,
        ]);

        if ((status || 'draft') === 'published') {
            await safeNotifyStudents({
                title: 'Bài thi mới đã được mở',
                message: `Bài thi "${title.trim()}" đã sẵn sàng để làm.`,
                type: 'quiz',
                link: `/quiz/${quizId}`,
            });
        }

        res.status(201).json({ success: true, message: 'Tạo bài thi thành công.', quizId });
    } catch (error) { next(error); }
};

exports.updateQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const { title, description, category_id, difficulty, duration, passing_score, status, settings } = req.body;
        
        const [existing] = await db.query(`SELECT id, title, status FROM quizzes WHERE id = ? AND created_by = ?`, [quizId, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        if (category_id && !await ensureTeacherCanUseCategory(teacherId, category_id)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        await db.query(`
            UPDATE quizzes 
            SET title = COALESCE(?, title), description = ?, category_id = COALESCE(?, category_id), 
                difficulty = COALESCE(?, difficulty), duration = COALESCE(?, duration), 
                passing_score = COALESCE(?, passing_score), status = COALESCE(?, status) 
            WHERE id = ?
        `, [title?.trim(), description?.trim() || null, category_id, difficulty, duration, passing_score, status, quizId]);

        if (settings) {
            const {
                shuffle_questions,
                shuffle_options,
                max_attempts,
                show_explanation,
                anti_cheat_enabled,
                max_tab_switches,
                fullscreen_mode,
            } = settings;
            await db.query(`
                UPDATE quiz_settings 
                SET shuffle_questions = COALESCE(?, shuffle_questions),
                    shuffle_options = COALESCE(?, shuffle_options),
                    max_attempts = COALESCE(?, max_attempts),
                    show_explanation = COALESCE(?, show_explanation),
                    anti_cheat_enabled = COALESCE(?, anti_cheat_enabled),
                    max_tab_switches = COALESCE(?, max_tab_switches),
                    fullscreen_mode = COALESCE(?, fullscreen_mode)
                WHERE quiz_id = ?
            `, [
                shuffle_questions !== undefined ? (shuffle_questions ? 1 : 0) : null,
                shuffle_options !== undefined ? (shuffle_options ? 1 : 0) : null,
                max_attempts !== undefined ? max_attempts : null,
                show_explanation !== undefined ? (show_explanation ? 1 : 0) : null,
                anti_cheat_enabled !== undefined ? (anti_cheat_enabled ? 1 : 0) : null,
                max_tab_switches !== undefined ? (Number(max_tab_switches) || 5) : null,
                fullscreen_mode !== undefined ? (fullscreen_mode ? 1 : 0) : null,
                quizId
            ]);
        }

        const previousQuiz = existing[0];
        if (status === 'published' && previousQuiz.status !== 'published') {
            await safeNotifyStudents({
                title: 'Bài thi mới đã được mở',
                message: `Bài thi "${title?.trim() || previousQuiz.title}" đã được xuất bản.`,
                type: 'quiz',
                link: `/quiz/${quizId}`,
            });
        }

        res.json({ success: true, message: 'Cập nhật bài thi thành công.' });
    } catch (error) { next(error); }
};

exports.deleteQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const [existing] = await db.query(`SELECT id FROM quizzes WHERE id = ? AND created_by = ?`, [quizId, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        await db.query(`DELETE FROM quizzes WHERE id = ?`, [quizId]);
        res.json({ success: true, message: 'Đã xóa bài thi.' });
    } catch (error) { next(error); }
};

exports.updateQuizQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const { questionIds } = req.body;

        if (!Array.isArray(questionIds)) return res.status(400).json({ message: 'Danh sách câu hỏi không hợp lệ.' });

        const [existing] = await db.query(`SELECT id FROM quizzes WHERE id = ? AND created_by = ?`, [quizId, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        if (!await ensureTeacherQuestions(teacherId, questionIds)) {
            return res.status(403).json({ message: 'Danh sách câu hỏi chứa câu hỏi không thuộc ngân hàng của bạn.' });
        }

        await db.query(`DELETE FROM quiz_questions WHERE quiz_id = ?`, [quizId]);
        
        for (let i = 0; i < questionIds.length; i++) {
            await db.query(`INSERT INTO quiz_questions (quiz_id, question_id, order_number) VALUES (?, ?, ?)`, [quizId, questionIds[i], i + 1]);
        }

        await db.query(`UPDATE quizzes SET question_count = ? WHERE id = ?`, [questionIds.length, quizId]);

        res.json({ success: true, message: 'Cập nhật câu hỏi thành công.' });
    } catch (error) { next(error); }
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

exports.getReports = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [rows] = await db.query(`
            SELECT q.id, q.title, q.status,
                   COUNT(a.id) AS total_attempts,
                   COUNT(DISTINCT a.user_id) AS unique_students,
                   COALESCE(ROUND(AVG(a.score), 1), 0) AS average_score,
                   SUM(CASE WHEN a.result = 'passed' THEN 1 ELSE 0 END) AS passed_attempts
            FROM quizzes q
            LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'submitted'
            WHERE q.created_by = ?
            GROUP BY q.id
            ORDER BY q.created_at DESC
        `, [teacherId]);
        res.json({ success: true, data: rows });
    } catch (error) { next(error); }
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
        const profile = await getTeacherProfileData(teacherId, req.user);
        res.json({ success: true, data: profile });
    } catch (error) { next(error); }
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

            const [user] = await db.query('SELECT password FROM users WHERE id = ?', [teacherId]);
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
            await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, teacherId]);
        }

        const profile = await getTeacherProfileData(teacherId, req.user);
        res.json({ success: true, message: 'Cập nhật hồ sơ thành công.', data: profile, profile });
    } catch (error) { next(error); }
};
