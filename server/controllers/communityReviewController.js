const communityReviewService = require('../services/communityReviewService');

exports.getReviews = async (req, res, next) => {
    try {
        const data = await communityReviewService.getReviewOverview(
            Number(req.params.quizId),
            Number(req.user.id),
            { page: req.query.page, limit: req.query.limit }
        );
        res.json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

exports.saveReview = async (req, res, next) => {
    try {
        const result = await communityReviewService.saveReview(
            Number(req.params.quizId),
            Number(req.user.id),
            req.body || {}
        );
        res.json({
            success: true,
            message: result.created
                ? 'Đã gửi đánh giá cho cộng đồng.'
                : 'Đã cập nhật đánh giá của bạn.',
            snapshotCreated: result.snapshotCreated,
            data: result.overview,
        });
    } catch (error) {
        next(error);
    }
};

exports.deleteReview = async (req, res, next) => {
    try {
        await communityReviewService.deleteReview(
            Number(req.params.quizId),
            Number(req.user.id)
        );
        res.json({ success: true, message: 'Đã xóa đánh giá của bạn.' });
    } catch (error) {
        next(error);
    }
};
