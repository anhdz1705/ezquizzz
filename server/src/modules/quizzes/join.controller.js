const {
    normalizeJoinCode,
    buildJoinLookupPayload,
    getQuizByJoinCode,
    getParticipant,
    joinQuizByCode,
} = require('./joinCode.service');

// HTTP shell cho luồng join của học viên (public lookup + lookup + join) —
// status code và message tiếng Việt giữ nguyên văn từ studentDashboardController cũ.

function getStudentId(req) {
    const studentId = Number(req.user?.id);
    if (studentId) return studentId;

    const error = new Error('Bạn cần đăng nhập bằng tài khoản học viên để truy cập.');
    error.statusCode = 401;
    throw error;
}

exports.publicJoinLookup = async (req, res, next) => {
    try {
        const code = normalizeJoinCode(req.params.code);
        if (!code) {
            return res.status(400).json({ message: 'Mã tham gia không hợp lệ.' });
        }

        const quiz = await getQuizByJoinCode(code);
        if (!quiz) {
            return res.status(404).json({ message: 'Không tìm thấy mã tham gia.' });
        }

        res.json({
            success: true,
            data: buildJoinLookupPayload(quiz),
        });
    } catch (error) {
        next(error);
    }
};

exports.lookupJoinCode = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const code = normalizeJoinCode(req.body?.code);
        if (!code) {
            return res.status(400).json({ message: 'Vui lòng nhập mã bài kiểm tra.' });
        }

        const quiz = await getQuizByJoinCode(code);
        if (!quiz) {
            return res.status(404).json({ message: 'Không tìm thấy mã tham gia.' });
        }

        const participant = await getParticipant(quiz.id, studentId);
        res.json({
            success: true,
            data: buildJoinLookupPayload(quiz, participant),
        });
    } catch (error) {
        next(error);
    }
};

exports.joinByCode = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const code = normalizeJoinCode(req.body?.code);
        if (!code) {
            return res.status(400).json({ message: 'Vui lòng nhập mã bài kiểm tra.' });
        }

        const joinedBy = req.body?.joinedBy === 'link' ? 'link' : 'code';
        const { quiz, participant } = await joinQuizByCode(code, studentId, joinedBy);
        res.status(201).json({
            success: true,
            message: 'Đã tham gia bài kiểm tra.',
            data: {
                quizId: quiz.id,
                participantStatus: participant?.status || 'joined',
                nextPath: `/quiz/${quiz.id}`,
            },
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};
