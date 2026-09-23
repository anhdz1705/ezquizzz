const db = require('../../infrastructure/database/pool');
const subscriptionService = require('../subscriptions/subscriptions.service');
const zalopayPaymentService = require('../../infrastructure/payments/zalopayClient');
const {
    safeJson,
    mapPayment,
    getPaymentRow,
    insertPendingTransaction,
    refreshPendingPayment,
    reconcilePendingPaymentsForUser,
} = require('./checkout.service');

// 3 handler thanh toán của giảng viên — move nguyên văn từ paymentController (ARCH-021).

exports.createZaloPaySubscriptionPayment = async (req, res, next) => {
    let transaction = null;
    try {
        const planCode = String(req.body?.planCode || '').trim();
        if (!planCode) {
            return res.status(400).json({ success: false, message: 'Vui lòng chọn gói cần thanh toán.' });
        }

        const [userRows] = await db.query(
            'SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1',
            [req.user.id]
        );
        const user = userRows[0];
        if (!user || user.role !== 'teacher') {
            return res.status(403).json({ success: false, message: 'Chỉ tài khoản giảng viên mới có thể thanh toán gói dịch vụ.' });
        }

        const plan = await subscriptionService.getPlanByCode(planCode);
        if (!plan) {
            return res.status(404).json({ success: false, message: 'Gói dịch vụ không tồn tại hoặc đã ngừng hoạt động.' });
        }
        if (plan.code === 'free' || Number(plan.price_monthly || 0) <= 0) {
            return res.status(400).json({ success: false, message: 'Gói Free không cần thanh toán.' });
        }

        transaction = await insertPendingTransaction(user.id, plan);
        const paymentOrder = await zalopayPaymentService.createZaloPayOrder({
            user,
            plan,
            transaction,
        });

        res.status(201).json({
            success: true,
            payment: {
                orderId: transaction.order_id,
                amount: Number(plan.price_monthly || 0),
                currency: 'VND',
                planCode: plan.code,
                planName: plan.name,
                paymentUrl: paymentOrder.paymentUrl,
                redirectUrl: paymentOrder.redirectUrl,
                qrCode: paymentOrder.qrCode || null,
            },
        });
    } catch (error) {
        if (transaction?.id) {
            try {
                await db.query(
                    `UPDATE payment_transactions
                     SET status = 'failed',
                         raw_response = COALESCE(raw_response, ?),
                         updated_at = CURRENT_TIMESTAMP
                     WHERE id = ?
                       AND status = 'pending'`,
                    [safeJson({ error: error.message }), transaction.id]
                );
            } catch (updateError) {
                console.error('Payment transaction failure update error:', updateError.message);
            }
        }
        next(error);
    }
};

exports.getTeacherPaymentStatus = async (req, res, next) => {
    try {
        const orderId = String(req.params.orderId || '').trim();
        if (!orderId) {
            return res.status(400).json({ success: false, message: 'Thiếu mã giao dịch.' });
        }

        let providerCheck = null;
        try {
            providerCheck = await refreshPendingPayment(orderId, req.user.id);
        } catch (error) {
            console.error('[ZaloPay] refreshPendingPayment error for', orderId, ':', error.message);
            providerCheck = {
                changed: false,
                error: error.message,
            };
        }

        const row = await getPaymentRow(orderId, req.user.id);
        if (!row) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy giao dịch thanh toán.' });
        }

        let subscription = null;
        if (row.status === 'success') {
            subscription = await subscriptionService.getTeacherSubscription(req.user.id);
        }

        res.json({
            success: true,
            payment: mapPayment(row, subscription, {
                providerCheck: providerCheck ? {
                    changed: Boolean(providerCheck.changed),
                    message: providerCheck.error || providerCheck.queryResponse?.return_message || null,
                } : null,
            }),
        });
    } catch (error) {
        next(error);
    }
};

exports.getTeacherPaymentHistory = async (req, res, next) => {
    try {
        await reconcilePendingPaymentsForUser(req.user.id);

        const [rows] = await db.query(
            `SELECT pt.*,
                    p.code AS plan_code,
                    p.name AS plan_name,
                    p.ai_credits_per_month AS plan_ai_credits_per_month,
                    p.max_ai_questions_per_request AS plan_max_ai_questions_per_request
             FROM payment_transactions pt
             JOIN subscription_plans p ON p.id = pt.plan_id
             WHERE pt.user_id = ?
             ORDER BY pt.created_at DESC
             LIMIT 30`,
            [req.user.id]
        );

        res.json({
            success: true,
            payments: rows.map((row) => mapPayment(row)),
        });
    } catch (error) {
        next(error);
    }
};
