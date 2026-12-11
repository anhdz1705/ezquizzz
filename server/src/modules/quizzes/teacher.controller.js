const quizzesService = require('./quizzes.service');
const { generateUniqueJoinCode } = require('./joinCode.service');
const { ensureTeacherCanUseCategory } = require('../categories/categories.service');
const {
    ensureTeacherQuestions,
    validateApprovedQuizQuestions,
} = require('../questions/questions.service');

function getFrontendBaseUrl() {
    return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function buildJoinLink(req, joinCode) {
    return `${getFrontendBaseUrl(req)}/join/${encodeURIComponent(joinCode)}`;
}

function mapJoinCodeResponse(req, quiz) {
    return {
        quizId: quiz.id,
        title: quiz.title,
        joinCode: quiz.join_code || null,
        joinEnabled: !!quiz.join_enabled,
        joinExpiresAt: quiz.join_expires_at || null,
        expiresAt: quiz.join_expires_at || null,
        joinMaxUses: Number(quiz.join_max_uses || 0),
        joinUseCount: Number(quiz.join_use_count || 0),
        joinRemainingUses: Number(quiz.join_max_uses || 0) > 0
            ? Math.max(Number(quiz.join_max_uses) - Number(quiz.join_use_count || 0), 0)
            : null,
        accessType: quiz.access_type || 'private',
        quizType: quiz.quiz_type || 'exam',
        joinLink: quiz.join_code ? buildJoinLink(req, quiz.join_code) : null,
    };
}

exports.getQuizzes = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const offset = (page - 1) * limit;
        const {
            scope = 'all',
            course_id = 'all',
            class_id = 'all',
            status = 'all',
            search = '',
        } = req.query;

        const { rows, total, statusCounts } = await quizzesService.listQuizzes(teacherId, {
            limit,
            offset,
            scope,
            course_id,
            class_id,
            status,
            search,
        });
        res.json({
            success: true,
            data: rows,
            statusCounts,
            pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
        });
    } catch (error) { next(error); }
};

exports.getQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quiz = await quizzesService.getQuizDetail(teacherId, req.params.id);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        res.json({ success: true, data: quiz });
    } catch (error) { next(error); }
};

exports.getQuizJoinCode = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quiz = await quizzesService.ensureTeacherOwnsQuiz(teacherId, req.params.quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        const payload = mapJoinCodeResponse(req, quiz);

        res.json({
            success: true,
            ...payload,
            data: payload,
        });
    } catch (error) { next(error); }
};

exports.enableQuizJoinCode = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.quizId;
        const quiz = await quizzesService.ensureTeacherOwnsQuiz(teacherId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const rotate = req.body?.rotate === true;
        const joinCode = !rotate && quiz.join_code
            ? quiz.join_code
            : await generateUniqueJoinCode();
        await quizzesService.enableJoinCode(teacherId, quizId, {
            joinCode,
            expiresAt: req.body?.expiresAt ?? null,
            maxUses: req.body?.maxUses ?? 0,
        });

        const updated = await quizzesService.ensureTeacherOwnsQuiz(teacherId, quizId);
        const payload = mapJoinCodeResponse(req, updated);
        res.json({
            success: true,
            message: 'Đã bật mã tham gia.',
            ...payload,
            data: payload,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        next(error);
    }
};

exports.disableQuizJoinCode = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.quizId;
        const quiz = await quizzesService.ensureTeacherOwnsQuiz(teacherId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        await quizzesService.disableJoinCode(teacherId, quizId);

        const updated = await quizzesService.ensureTeacherOwnsQuiz(teacherId, quizId);
        const payload = mapJoinCodeResponse(req, updated);
        res.json({
            success: true,
            message: 'Đã tắt mã tham gia.',
            ...payload,
            data: payload,
        });
    } catch (error) { next(error); }
};

exports.createQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { title, category_id } = req.body;

        if (!title?.trim()) return res.status(400).json({ message: 'Tên bài thi không được để trống.' });
        if (category_id && !await ensureTeacherCanUseCategory(teacherId, category_id)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        const quizId = await quizzesService.createQuiz(teacherId, req.body);
        res.status(201).json({ success: true, message: 'Tạo bài thi thành công.', quizId });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        next(error);
    }
};

exports.updateQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const { category_id } = req.body;

        const previousQuiz = await quizzesService.findOwnQuiz(teacherId, quizId);
        if (!previousQuiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        if (category_id && !await ensureTeacherCanUseCategory(teacherId, category_id)) {
            return res.status(403).json({ message: 'Bạn không có quyền sử dụng danh mục này.' });
        }

        await quizzesService.updateQuiz(teacherId, quizId, req.body, previousQuiz);

        res.json({ success: true, message: 'Cập nhật bài thi thành công.' });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
                details: error.details,
            });
        }
        next(error);
    }
};

exports.getQuizCloMatrix = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const data = await quizzesService.getQuizCloMatrix(teacherId, quizId);
        res.json({ success: true, data });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        next(error);
    }
};

exports.releaseQuizResults = async (req, res, next) => {
    try {
        const actorId = req.user.id;
        const quizId = req.params.id;
        const quiz = await quizzesService.findReleasableQuiz(actorId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const releasedCount = await quizzesService.releaseQuizResults(quizId, quiz.title, {
            actorRole: req.user.role,
        });

        res.json({
            success: true,
            message: 'Đã trả điểm và mở đáp án cho sinh viên.',
            releasedCount,
        });
    } catch (error) { next(error); }
};

exports.deleteQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const quiz = await quizzesService.findOwnQuiz(teacherId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        await quizzesService.deleteQuiz(quizId);
        res.json({ success: true, message: 'Đã xóa bài thi.' });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        next(error);
    }
};

exports.updateQuizQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const questionIds = req.body.questionIds
            || (req.body.questions || []).map((question) => question.id);
        const blueprintRules = req.body.blueprintRules || [];
        const examSetCount = Number(req.body.exam_set_count || req.body.examSetCount || 2);
        const examSets = Array.isArray(req.body.examSets) ? req.body.examSets : null;
        const regenerateSets = Boolean(req.body.regenerateSets);

        if (!Array.isArray(questionIds)) return res.status(400).json({ message: 'Danh sách câu hỏi không hợp lệ.' });

        const quiz = await quizzesService.findOwnQuiz(teacherId, quizId);
        if (!quiz) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const examSetQuestionIds = Array.isArray(examSets)
            ? Array.from(new Set(
                examSets.flatMap((set) => (
                    Array.isArray(set?.questions)
                        ? set.questions
                            .map((q) => Number(q?.question_id || q?.id))
                            .filter((id) => Number.isInteger(id) && id > 0)
                        : []
                ))
            ))
            : [];
        const allQuestionIdsToValidate = Array.from(new Set([
            ...questionIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0),
            ...examSetQuestionIds,
        ]));

        if (!await ensureTeacherQuestions(teacherId, allQuestionIdsToValidate, undefined, quiz.course_id)) {
            return res.status(403).json({ message: 'Danh sách câu hỏi chứa câu hỏi không thuộc ngân hàng học phần của bạn.' });
        }
        await validateApprovedQuizQuestions(allQuestionIdsToValidate, quiz.course_id);

        const result = await quizzesService.setQuizQuestions(quizId, questionIds, {
            teacherId,
            courseId: quiz.course_id || null,
            categoryId: quiz.category_id || null,
            questions: req.body.questions,
            blueprintRules,
            examSetCount,
            examSets,
            regenerateSets,
        });

        res.json({
            success: true,
            message: 'Cập nhật câu hỏi và ngân hàng bộ đề cố định thành công.',
            examSetCount: result.examSetCount,
            examSets: result.examSets,
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        next(error);
    }
};

exports.checkBlueprintAvailability = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const courseId = req.body.courseId || req.body.course_id || null;
        const categoryId = req.body.categoryId || req.body.category_id || null;
        const rawRules = req.body.blueprintRules || req.body.rules || [];
        const normalizedRules = rawRules.map((r) => ({
            ...r,
            questionCount: Number(r.questionCount || r.count || 1),
            count: Number(r.count || r.questionCount || 1),
            clo_id: r.clo_id ? Number(r.clo_id) : (r.cloId ? Number(r.cloId) : null),
            bloom_level: r.bloom_level || r.bloomLevel || null,
            difficulty: r.difficulty || 'all',
            points: Number(r.points || r.target_score || 1),
        }));
        const results = await quizzesService.checkBlueprintAvailability(teacherId, {
            courseId,
            categoryId,
            rules: normalizedRules,
        });
        res.json({ success: true, data: results });
    } catch (error) {
        next(error);
    }
};

exports.generateSamplePreview = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const courseId = req.body.courseId || req.body.course_id || null;
        const categoryId = req.body.categoryId || req.body.category_id || null;
        const setCount = Math.min(Math.max(Number(req.body.examSetCount || req.body.exam_set_count || req.body.setCount || 2), 1), 20);
        const rawRules = req.body.blueprintRules || req.body.rules || [];
        const normalizedRules = rawRules.map((r) => ({
            ...r,
            questionCount: Number(r.questionCount || r.count || 1),
            count: Number(r.count || r.questionCount || 1),
            clo_id: r.clo_id ? Number(r.clo_id) : (r.cloId ? Number(r.cloId) : null),
            bloom_level: r.bloom_level || r.bloomLevel || null,
            difficulty: r.difficulty || 'all',
            points: Number(r.points || r.target_score || 1),
        }));
        const preview = await quizzesService.generateBlueprintSamplePreview(teacherId, {
            courseId,
            categoryId,
            rules: normalizedRules,
            setCount,
        });
        res.json({
            success: true,
            data: {
                questions: preview.questions || [],
                examSets: preview.examSets || [],
                examSetCount: preview.examSetCount || setCount,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.scheduleCommonQuizForClass = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const result = await quizzesService.scheduleCommonQuizForClass(teacherId, quizId, req.body);
        res.status(201).json(result);
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message,
            });
        }
        next(error);
    }
};
