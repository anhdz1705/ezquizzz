const crypto = require('crypto');
const questionsService = require('./questions.service');
const questionExcelImportService = require('./questionExcelImport.service');
const assignmentsService = require('../academic/assignments.service');
const { ensureTeacherCanUseCategory } = require('../categories/categories.service');
const { verifyImageUpload } = require('../../shared/imageSignature');
const { writeQuestionImageFile } = require('../../infrastructure/storage/questionImageStorage');

const MAX_QUESTION_IMAGE_SIZE = 5 * 1024 * 1024;

async function readMultipartRequestBody(req, maxBytes) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes) {
            const error = new Error('File ảnh minh họa vượt quá dung lượng tối đa 5MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

function parseMultipartImage(buffer, boundary) {
    const body = buffer.toString('latin1');
    const parts = body.split(`--${boundary}`);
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
        const fileNameMatch = rawHeaders.match(/filename="([^"]*)"/);
        const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i);

        if (nameMatch && fileNameMatch && fileNameMatch[1]) {
            file = {
                fieldName: nameMatch[1],
                originalName: Buffer.from(fileNameMatch[1], 'latin1').toString('utf8'),
                mimeType: typeMatch?.[1]?.trim().toLowerCase() || 'application/octet-stream',
                buffer: Buffer.from(content, 'latin1'),
            };
        }
    });

    return file;
}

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
            review_status = 'all',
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
            { search, category, difficulty, status, review_status, course_id, clo_id, bloom_level },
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
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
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
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        return next(error);
    }
};

exports.downloadQuestionImportTemplate = async (req, res, next) => {
    try {
        const courseId = req.query.course_id || req.query.courseId || null;
        const workbook = await questionExcelImportService.generateQuestionTemplateWorkbook(req.user.id, { courseId });
        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
            'Content-Disposition',
            'attachment; filename="mau_nhap_cau_hoi_clo.xlsx"'
        );
        await workbook.xlsx.write(res);
        return res.end();
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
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
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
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
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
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
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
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
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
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
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        return next(error);
    }
};

exports.bulkDeleteQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const result = await questionsService.bulkDeleteQuestions(teacherId, req.body.question_ids);
        const message = result.skippedCount > 0
            ? `Đã xóa ${result.deletedCount} câu hỏi. Giữ lại ${result.skippedCount} câu không thể xóa (đang thuộc đề thi đã phát hành hoặc không có quyền).`
            : `Đã xóa ${result.deletedCount} câu hỏi khỏi ngân hàng.`;
        return res.json({
            success: true,
            message,
            ...result,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        return next(error);
    }
};

exports.reviewQuestion = async (req, res, next) => {
    try {
        const result = await questionsService.reviewQuestion(req.user.id, req.params.id, req.body);
        const actionMsg = {
            approved: 'Đã duyệt câu hỏi vào ngân hàng đề thi chuẩn.',
            needs_revision: 'Đã gửi gợi ý chỉnh sửa cho người biên soạn.',
            rejected: 'Đã từ chối câu hỏi.',
        };
        return res.json({
            success: true,
            message: actionMsg[result.review_status] || 'Đã cập nhật kết quả phản biện.',
            data: result,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        return next(error);
    }
};

exports.bulkReviewQuestions = async (req, res, next) => {
    try {
        const result = await questionsService.bulkReviewQuestions(req.user.id, req.body);
        return res.json({
            success: true,
            message: `Đã xử lý phản biện cho ${result.reviewedCount} câu hỏi.`,
            ...result,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        return next(error);
    }
};

exports.getCourseCloBanks = async (req, res, next) => {
    try {
        const data = await questionsService.getCourseCloBanksSummary(req.user.id, Number(req.params.courseId));
        return res.json({
            success: true,
            ...data,
            data,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        return next(error);
    }
};

exports.getMyAssignments = async (req, res, next) => {
    try {
        const summary = await assignmentsService.getTeacherAcademicAssignmentsSummary(req.user.id, req.user.role);
        return res.json({
            success: true,
            ...summary,
            data: summary,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        return next(error);
    }
};

exports.uploadQuestionImage = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const contentType = req.headers['content-type'] || '';
        const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[1]
            || contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[2];

        if (!boundary) {
            return res.status(400).json({ message: 'Thiếu multipart boundary.' });
        }

        const body = await readMultipartRequestBody(req, MAX_QUESTION_IMAGE_SIZE + 1024 * 128);
        const file = parseMultipartImage(body, boundary);

        if (!file || !['image', 'file'].includes(file.fieldName)) {
            return res.status(400).json({ message: 'Vui lòng chọn tệp hình ảnh minh họa.' });
        }

        if (file.buffer.length > MAX_QUESTION_IMAGE_SIZE) {
            return res.status(413).json({ message: 'Dung lượng ảnh tối đa là 5MB.' });
        }

        const imageCheck = verifyImageUpload(file.buffer, file.mimeType);
        if (!imageCheck.valid) {
            return res.status(400).json({ message: imageCheck.message });
        }

        const filename = `q-${teacherId}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${imageCheck.extension}`;
        const { publicPath } = await writeQuestionImageFile(filename, file.buffer);

        return res.status(201).json({
            success: true,
            message: 'Tải ảnh minh họa thành công.',
            imageUrl: publicPath,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        return next(error);
    }
};
