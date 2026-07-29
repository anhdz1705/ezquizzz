const smartReviewService = require('./smartReview.service');

exports.getDueCards = async (req, res, next) => {
    try {
        const data = await smartReviewService.listDueCards(req.user.id, req.query.limit);
        res.json({ success: true, data, dueCount: data.length });
    } catch (error) {
        next(error);
    }
};

exports.answerCard = async (req, res, next) => {
    try {
        const result = await smartReviewService.answerCard(
            req.user.id,
            Number(req.params.cardId),
            req.body
        );
        if (!result) return res.status(404).json({ message: 'Không tìm thấy thẻ ôn tập.' });
        return res.json({ success: true, ...result });
    } catch (error) {
        return next(error);
    }
};
