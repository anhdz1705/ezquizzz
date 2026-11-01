const questionsService = require('./questions.service');
const questionExcelImportService = require('./questionExcelImport.service');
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
        const {
            search = '',
            category = 'all',
            difficulty = 'all',
            status = 'active',
            course_id = 'all',
            clo_id = 'all',
            bloom_level = 'all',
        } = req.query;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const offset = (page - 1) * limit;
        const reqContext = { ip: req.ip, userAgent: req.get('user-agent') };
        const { rows, total, stats } = await questionsService.listQuestions(
            teacherId,
            { search, category, difficulty, status, course_id, clo_id, bloom_level },
            { page, limit, offset },
            reqContext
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
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.getQuestion = async (req, res, next) => {
    try {
        const reqContext = { ip: req.ip, userAgent: req.get('user-agent') };
        const question = await questionsService.getQuestionWithOptions(req.user.id, req.params.id, reqContext);
        if (!question) return res.status(404).json({ message: 'Không tìm thấy câu hỏi hoặc bạn không có quyền truy cập.' });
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
            course_id,
            bloom_level,
            clo_id,
            clos,
            weight,
        } = req.body;
        if (category_id && !await ensureTeacherCanUseCategory(teacherId, category_id)) {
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
            course_id,
            bloom_level,
            clo_id,
            clos,
            weight,
        });
        return res.status(201).json({
            success: true,
            message: 'Tạo câu hỏi thành công.',
            questionId,
        });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.downloadQuestionImportTemplate = async (req, res, next) => {
    try {
        const workbook = await questionExcelImportService.generateQuestionTemplateWorkbook(req.user.id);
        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
            'Content-Disposition',
            'attachment; filename="mau_nhap_cau_hoi_ezquizzz.xlsx"'
        );
        await workbook.xlsx.write(res);
        return res.end();
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.importQuestionsExcel = async (req, res, next) => {
    try {
        const buffer = await questionExcelImportService.readExcelBuffer(req);
        const courseId = req.query.course_id || req.query.courseId || null;
        const result = await questionExcelImportService.importQuestionsFromExcel(
            req.user.id,
            buffer,
            { courseId }
        );
        return res.status(201).json({
            success: true,
            message: `Đã nhập thành công ${result.createdCount} câu hỏi từ file Excel.`,
            ...result,
        });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.bulkCreateQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const rawCategoryId = req.body.categoryId ?? req.body.category_id;
        const categoryId = rawCategoryId ? Number(rawCategoryId) : null;
        const courseId = req.body.courseId ?? req.body.course_id ?? null;
        if (categoryId && !await ensureTeacherCanUseCategory(teacherId, categoryId)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }
        const questionIds = await questionsService.bulkCreateQuestions(
            teacherId,
            categoryId,
            req.body.questions,
            req.body.topic,
            { courseId }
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

exports.bulkAssignClo = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const result = await questionsService.bulkAssignClo(teacherId, req.body);
        return res.json({
            success: true,
            message: `Đã gán học phần và chuẩn đầu ra cho ${result.count} câu hỏi thành công.`,
            ...result,
        });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.updateQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const access = await questionsService.canTeacherEditQuestion(teacherId, req.params.id);
        if (!access.allowed) {
            return res.status(access.statusCode || 403).json({ message: access.message });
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
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.deleteQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const access = await questionsService.canTeacherEditQuestion(teacherId, req.params.id);
        if (!access.allowed) {
            return res.status(access.statusCode || 403).json({ message: access.message });
        }
        await questionsService.deleteQuestion(teacherId, req.params.id);
        return res.json({ success: true, message: 'Đã xóa câu hỏi.' });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.approveQuestion = async (req, res, next) => {
    try {
        const result = await questionsService.approveQuestion(req.user.id, req.params.id);
        return res.json(result);
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};

exports.rejectQuestion = async (req, res, next) => {
    try {
        const result = await questionsService.rejectQuestion(req.user.id, req.params.id, req.body?.reason);
        return res.json(result);
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
        return next(error);
    }
};
