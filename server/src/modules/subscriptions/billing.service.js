const db = require('../../infrastructure/database/pool');
const subscriptionService = require('./subscriptions.service');

/**
 * Billing read-model service — SQL chuyển nguyên văn từ teacherBillingController
 * (ARCH-016). Điều kiện lọc được build tại đây từ filter đã parse ở controller.
 */

async function getOverviewRows(teacherId) {
    await subscriptionService.ensureTeacherHasSubscription(teacherId);

    const [[subscriptionRows], [paymentRows]] = await Promise.all([
        db.query(
            `SELECT us.status AS subscription_status,
                    us.started_at,
                    us.expires_at,
                    p.code AS plan_code,
                    p.name AS plan_name,
                    p.price_monthly,
                    b.monthly_quota,
                    b.bonus_credits,
                    b.remaining_credits,
                    b.used_credits,
                    b.period_start,
                    b.period_end
             FROM user_subscriptions us
             JOIN subscription_plans p ON p.id = us.plan_id
             LEFT JOIN ai_credit_balances b ON b.user_id = us.user_id
             WHERE us.user_id = ?
             LIMIT 1`,
            [teacherId]
        ),
        db.query(
            `SELECT
                COALESCE(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) AS total_paid,
                COALESCE(SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END), 0) AS success_payments,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_payments,
                COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_payments
             FROM payment_transactions
             WHERE user_id = ?`,
            [teacherId]
        ),
    ]);

    return {
        subscriptionRow: subscriptionRows[0] || {},
        paymentRow: paymentRows[0] || {},
    };
}

async function listPaymentHistory(teacherId, { status, provider, fromDate, toDate, limit, offset }) {
    const conditions = ['pt.user_id = ?'];
    const params = [teacherId];

    if (status) {
        conditions.push('pt.status = ?');
        params.push(status);
    }
    if (provider) {
        conditions.push('pt.provider = ?');
        params.push(provider);
    }
    if (fromDate) {
        conditions.push('pt.created_at >= ?');
        params.push(fromDate);
    }
    if (toDate) {
        conditions.push('pt.created_at <= ?');
        params.push(toDate);
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const [countRows, paymentRows] = await Promise.all([
        db.query(
            `SELECT COUNT(*) AS total
             FROM payment_transactions pt
             JOIN subscription_plans p ON p.id = pt.plan_id
             ${whereSql}`,
            params
        ),
        db.query(
            `SELECT pt.id,
                    pt.order_id,
                    pt.provider,
                    pt.amount,
                    pt.currency,
                    pt.status,
                    pt.provider_transaction_id,
                    pt.paid_at,
                    pt.created_at,
                    p.code AS plan_code,
                    p.name AS plan_name
             FROM payment_transactions pt
             JOIN subscription_plans p ON p.id = pt.plan_id
             ${whereSql}
             ORDER BY pt.created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        ),
    ]);

    return {
        total: Number(countRows[0][0]?.total || 0),
        rows: paymentRows[0],
    };
}

async function listCreditHistory(teacherId, { type, fromDate, toDate, limit, offset }) {
    const conditions = ['tx.user_id = ?'];
    const params = [teacherId];

    if (type) {
        conditions.push('tx.type = ?');
        params.push(type);
    }
    if (fromDate) {
        conditions.push('tx.created_at >= ?');
        params.push(fromDate);
    }
    if (toDate) {
        conditions.push('tx.created_at <= ?');
        params.push(toDate);
    }

    const whereSql = `WHERE ${conditions.join(' AND ')}`;
    const [countRows, creditRows] = await Promise.all([
        db.query(
            `SELECT COUNT(*) AS total
             FROM ai_credit_transactions tx
             ${whereSql}`,
            params
        ),
        db.query(
            `SELECT tx.id,
                    tx.type,
                    tx.amount,
                    tx.balance_after,
                    tx.reason,
                    tx.reference_type,
                    tx.reference_id,
                    tx.metadata,
                    tx.created_at
             FROM ai_credit_transactions tx
             ${whereSql}
             ORDER BY tx.created_at DESC, tx.id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        ),
    ]);

    return {
        total: Number(countRows[0][0]?.total || 0),
        rows: creditRows[0],
    };
}

module.exports = {
    getOverviewRows,
    listPaymentHistory,
    listCreditHistory,
};
