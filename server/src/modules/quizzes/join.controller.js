const {
    normalizeJoinCode,
    buildJoinLookupPayload,
    getQuizByJoinCode,
    getParticipant,
    upsertParticipant,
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

        const quiz = await getQuizByJoinCode(code);
        if (!quiz) {
            return res.status(404).json({ message: 'Không tìm thấy mã tham gia.' });
        }

        const lookup = buildJoinLookupPayload(quiz);
        if (!lookup.canJoin) {
            return res.status(403).json({ message: lookup.joinStatus.reason || 'Mã tham gia không khả dụng.' });
        }

        const joinedBy = req.body?.joinedBy === 'link' ? 'link' : 'code';
        await upsertParticipant(quiz.id, studentId, joinedBy);

        const participant = await getParticipant(quiz.id, studentId);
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
        next(error);
    }
};
