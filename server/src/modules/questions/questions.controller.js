const questionsService = require('./questions.service');
const csvImportService = require('./csvImport.service');
const { ensureTeacherCanUseCategory } = require('../categories/categories.service');

function validateQuestionOptions(questionType, options) {
    const type = questionType || 'single_choice';
    const correctCount = options.filter((option) => option.is_correct).length;
    if (type === 'fill_blank') {
        return options.length >= 1 ? null : 'Câu điền khuyết cần ít nhất một đáp án chấp nhận.';
    }
    if (type === 'true_false' && (options.length !== 2 || correctCount !== 1)) {
        return 'Câu đúng/sai cần đúng hai lựa chọn và một đáp án đúng.';
    }
    if (type === 'multiple_choice' && (options.length < 2 || correctCount < 2)) {
        return 'Câu nhiều lựa chọn cần ít nhất hai đáp án đúng.';
    }
    if (type === 'single_choice' && (options.length < 2 || correctCount !== 1)) {
        return 'Câu một lựa chọn cần ít nhất hai phương án và đúng một đáp án đúng.';
    }
    return null;
}

exports.getQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { search = '', category = 'all', difficulty = 'all', status = 'active' } = req.query;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const offset = (page - 1) * limit;
        const { rows, total, stats } = await questionsService.listQuestions(
            teacherId,
            { search, category, difficulty, status },
            { page, limit, offset }
        );
        res.json({
            success: true,
            data: rows,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(Math.ceil(total / limit), 1),
            },
            stats,
        });
    } catch (error) {
        next(error);
    }
};

exports.getQuestion = async (req, res, next) => {
    try {
        const question = await questionsService.getQuestionWithOptions(req.user.id, req.params.id);
        if (!question) return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        return res.json({ success: true, data: question });
    } catch (error) {
        return next(error);
    }
};

exports.createQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const {
            content,
            category_id,
            topic,
            difficulty,
            question_type,
            explanation,
            options,
        } = req.body;
        if (!await ensureTeacherCanUseCategory(teacherId, category_id)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }
        const optionError = validateQuestionOptions(question_type, options || []);
        if (optionError) return res.status(400).json({ message: optionError });
        const questionId = await questionsService.createQuestion(teacherId, {
            content,
            category_id,
            topic,
            difficulty,
            question_type,
            explanation,
            options,
        });
        return res.status(201).json({
            success: true,
            message: 'Tạo câu hỏi thành công.',
            questionId,
        });
    } catch (error) {
        return next(error);
    }
};

exports.importQuestionsCsv = async (req, res, next) => {
    try {
        const text = await csvImportService.readCsvBody(req);
        const result = await csvImportService.importCsv(req.user.id, text);
        return res.status(201).json({
            success: true,
            message: `Đã import ${result.createdCount} câu hỏi trong một giao dịch.`,
            ...result,
        });
    } catch (error) {
        return next(error);
    }
};

exports.bulkCreateQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const categoryId = Number(req.body.categoryId ?? req.body.category_id);
        if (!await ensureTeacherCanUseCategory(teacherId, categoryId)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }
        const questionIds = await questionsService.bulkCreateQuestions(
            teacherId,
            categoryId,
            req.body.questions,
            req.body.topic
        );
        return res.status(201).json({
            success: true,
            message: `Đã lưu ${questionIds.length} câu hỏi vào ngân hàng.`,
            createdCount: questionIds.length,
            questionIds,
        });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.updateQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        if (!await questionsService.findOwnQuestion(teacherId, req.params.id)) {
            return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        }
        if (
            req.body.category_id
            && !await ensureTeacherCanUseCategory(teacherId, req.body.category_id)
        ) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }
        const optionError = validateQuestionOptions(
            req.body.question_type,
            req.body.options || []
        );
        if (optionError) return res.status(400).json({ message: optionError });
        await questionsService.updateQuestion(teacherId, req.params.id, req.body);
        return res.json({ success: true, message: 'Cập nhật câu hỏi thành công.' });
    } catch (error) {
        return next(error);
    }
};

exports.deleteQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        if (!await questionsService.findOwnQuestion(teacherId, req.params.id)) {
            return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        }
        await questionsService.deleteQuestion(teacherId, req.params.id);
        return res.json({ success: true, message: 'Đã xóa câu hỏi.' });
    } catch (error) {
        return next(error);
    }
};
