const questionsService = require('./questions.service');
const { ensureTeacherCanUseCategory } = require('../categories/categories.service');

// HTTP shell — status code + message tiếng Việt giữ nguyên văn từ teacherController cũ.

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
            pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
            stats,
        });
    } catch (error) { next(error); }
};

exports.getQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const question = await questionsService.getQuestionWithOptions(teacherId, req.params.id);
        if (!question) return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        res.json({ success: true, data: question });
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

        const questionId = await questionsService.createQuestion(teacherId, {
            content, category_id, topic, difficulty, explanation, options,
        });
        res.status(201).json({ success: true, message: 'Tạo câu hỏi thành công.', questionId });
    } catch (error) { next(error); }
};

exports.bulkCreateQuestions = async (req, res, next) => {
    const teacherId = req.user.id;

    try {
        const categoryId = Number(req.body.categoryId ?? req.body.category_id);
        if (!categoryId) return res.status(400).json({ message: 'Vui lòng chọn danh mục.' });
        if (!await ensureTeacherCanUseCategory(teacherId, categoryId)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        const questionIds = await questionsService.bulkCreateQuestions(
            teacherId,
            categoryId,
            req.body.questions,
            req.body.topic
        );

        res.status(201).json({
            success: true,
            message: `Đã lưu ${questionIds.length} câu hỏi vào ngân hàng.`,
            createdCount: questionIds.length,
            questionIds,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};

exports.updateQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { content, category_id, topic, difficulty, explanation, options } = req.body;
        if (!await questionsService.findOwnQuestion(teacherId, req.params.id)) {
            return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        }
        if (category_id && !await ensureTeacherCanUseCategory(teacherId, category_id)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }
        if (options && (options.length < 2 || !options.some((option) => option.is_correct))) {
            return res.status(400).json({ message: 'Câu hỏi cần ít nhất 2 đáp án và 1 đáp án đúng.' });
        }

        await questionsService.updateQuestion(teacherId, req.params.id, {
            content, category_id, topic, difficulty, explanation, options,
        });
        res.json({ success: true, message: 'Cập nhật câu hỏi thành công.' });
    } catch (error) { next(error); }
};

exports.deleteQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        if (!await questionsService.findOwnQuestion(teacherId, req.params.id)) {
            return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        }
        await questionsService.deleteQuestion(teacherId, req.params.id);
        res.json({ success: true, message: 'Đã xóa câu hỏi.' });
    } catch (error) { next(error); }
};
