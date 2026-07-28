const contributionsService = require('./contributions.service');
const {
    COMMUNITY_STATUSES,
    COMMUNITY_APPROVAL_REWARD_CREDITS,
    clean,
} = contributionsService;

// HTTP shell cho Admin — response shape + message tiếng Việt giữ nguyên văn.

function buildMeta(req) {
    return {
        userId: req.user?.id || null,
        ipAddress: req.ip || null,
        userAgent: req.get('user-agent')?.slice(0, 500) || null,
    };
}

exports.getAdminContributions = async (req, res, next) => {
    try {
        const requestedStatus = clean(req.query.status, 30) || 'pending';
        const status = requestedStatus === 'all' ? null : requestedStatus;
        if (status && !COMMUNITY_STATUSES.has(status)) {
            return res.status(400).json({ message: 'Trạng thái đóng góp không hợp lệ.' });
        }
        const search = clean(req.query.search, 120);
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
        const offset = (page - 1) * limit;

        const { rows, total, statusRows } = await contributionsService.listAdminContributions({
            status, search, limit, offset,
        });

        const stats = statusRows.reduce((result, row) => {
            result[row.status] = Number(row.total || 0);
            return result;
        }, { pending: 0, approved: 0, rejected: 0, withdrawn: 0 });
        res.json({
            success: true,
            data: rows,
            stats,
            approvalRewardCredits: COMMUNITY_APPROVAL_REWARD_CREDITS,
            pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
        });
    } catch (error) {
        next(error);
    }
};

exports.getAdminContributionDetail = async (req, res, next) => {
    try {
        const quizId = Number(req.params.quizId);
        const detail = await contributionsService.getContributionDetail(quizId);
        if (!detail) return res.status(404).json({ message: 'Không tìm thấy đóng góp quiz.' });

        res.json({
            success: true,
            data: {
                ...detail.quiz,
                approvalRewardCredits: COMMUNITY_APPROVAL_REWARD_CREDITS,
                settings: detail.settings,
                questions: detail.questions,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.approveContribution = async (req, res, next) => {
    try {
        const quizId = Number(req.params.quizId);
        const adminNote = clean(req.body?.adminNote, 1000) || null;
        const submissionVersion = Number(req.body?.submissionVersion);

        const { reward, nextVersion } = await contributionsService.approveContribution(
            quizId,
            adminNote,
            req.user.id,
            buildMeta(req),
            submissionVersion
        );

        res.json({
            success: true,
            message: reward.granted
                ? `Đã duyệt, công khai quiz và thưởng ${reward.amount} AI Credits cho Giảng viên.`
                : 'Đã duyệt lại và công khai quiz. Phần thưởng của quiz này đã được cấp trước đó.',
            rewardGranted: reward.granted,
            rewardCredits: reward.granted ? Number(reward.amount || 0) : 0,
            creditBalance: reward.remaining,
            communityVersion: nextVersion,
            resultPolicy: {
                showResultAfter: 'immediately',
                showExplanation: true,
                leaderboardAfterSubmit: true,
            },
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};

exports.rejectContribution = async (req, res, next) => {
    try {
        const quizId = Number(req.params.quizId);
        const adminNote = clean(req.body?.adminNote, 1000);
        if (!adminNote) return res.status(400).json({ message: 'Vui lòng nhập lý do từ chối.' });

        await contributionsService.rejectContribution(quizId, adminNote, req.user.id, buildMeta(req));

        res.json({ success: true, message: 'Đã từ chối quiz và gửi lý do cho Giảng viên.' });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        next(error);
    }
};
