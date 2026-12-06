const db = require('../../infrastructure/database/pool');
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

    const error = new Error('Bạn cần đăng nhập bằng tài khoản sinh viên để truy cập.');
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

        let isEnrolled = true;
        let enrollmentMeta = {};
        if (quiz.classId) {
            const userEmail = (req.user?.email || '').trim().toLowerCase();
            const [enrollmentRows] = await db.query(
                `SELECT status, ban_reason FROM class_enrollments
                 WHERE class_id = ?
                   AND (student_id = ? OR LOWER(email) = LOWER(?))
                 LIMIT 1`,
                [quiz.classId, studentId, userEmail]
            );
            const enrollment = enrollmentRows[0] || null;
            if (enrollment?.status === 'banned') {
                isEnrolled = false;
                enrollmentMeta = {
                    isBanned: true,
                    enrollmentStatus: 'banned',
                    banReason: enrollment.ban_reason || null,
                };
            } else if (enrollment?.status === 'withdrawn') {
                isEnrolled = false;
                enrollmentMeta = {
                    isWithdrawn: true,
                    enrollmentStatus: 'withdrawn',
                };
            } else if (quiz.isStrictRoster !== false) {
                if (!enrollment || enrollment.status !== 'enrolled') {
                    isEnrolled = false;
                    enrollmentMeta = {
                        enrollmentStatus: enrollment?.status || null,
                    };
                }
            }
        }

        const participant = await getParticipant(quiz.id, studentId);
        res.json({
            success: true,
            data: buildJoinLookupPayload(quiz, participant, isEnrolled, enrollmentMeta),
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
        const userEmail = req.user?.email || '';
        const { quiz, participant } = await joinQuizByCode(code, studentId, joinedBy, userEmail);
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
            return res.status(error.statusCode).json({
                message: error.message,
                ...(error.code ? { code: error.code } : {}),
            });
        }
        next(error);
    }
};
