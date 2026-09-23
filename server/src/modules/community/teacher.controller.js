const contributionsService = require('./contributions.service');
const {
    MIN_COMMUNITY_QUESTIONS,
    COMMUNITY_APPROVAL_REWARD_CREDITS,
    clean,
} = contributionsService;

// HTTP shell — response shape + message tiếng Việt giữ nguyên văn từ
// communityContributionController cũ; lỗi statusCode từ service được map lại.

function buildMeta(req) {
    return {
        userId: req.user?.id || null,
        ipAddress: req.ip || null,
        userAgent: req.get('user-agent')?.slice(0, 500) || null,
    };
}

exports.getTeacherContributions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const rows = await contributionsService.listTeacherContributions(teacherId);

        const stats = rows.reduce((result, row) => {
            const status = row.communityStatus || 'none';
            result.total += 1;
            result[status] = (result[status] || 0) + 1;
            return result;
        }, { total: 0, none: 0, pending: 0, approved: 0, rejected: 0, withdrawn: 0 });

        res.json({
            success: true,
            data: rows,
            stats,
            minimumQuestions: MIN_COMMUNITY_QUESTIONS,
            approvalRewardCredits: COMMUNITY_APPROVAL_REWARD_CREDITS,
        });
    } catch (error) {
        next(error);
    }
};

exports.submitContribution = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = Number(req.params.quizId);
        const submissionNote = clean(req.body?.submissionNote, 500) || null;

        await contributionsService.submitContribution(teacherId, quizId, submissionNote, buildMeta(req));

        res.json({ success: true, message: 'Đã gửi quiz cho Admin kiểm duyệt.', communityStatus: 'pending' });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};

exports.withdrawContribution = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = Number(req.params.quizId);

        await contributionsService.withdrawContribution(teacherId, quizId, buildMeta(req));

        res.json({ success: true, message: 'Đã rút quiz khỏi thư viện cộng đồng.', communityStatus: 'withdrawn' });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};
