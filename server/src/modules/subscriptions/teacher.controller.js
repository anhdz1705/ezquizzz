const subscriptionService = require('./subscriptions.service');

// HTTP shell — response shape giữ nguyên văn từ teacherController cũ.

exports.getMySubscription = async (req, res, next) => {
    try {
        const subscription = await subscriptionService.getTeacherSubscription(req.user.id);
        res.json({ success: true, subscription });
    } catch (error) { next(error); }
};

exports.getSubscriptionPlans = async (req, res, next) => {
    try {
        const plans = await subscriptionService.getSubscriptionPlans();
        res.json({ success: true, plans, data: plans });
    } catch (error) { next(error); }
};
