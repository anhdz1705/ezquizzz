const db = require('../../infrastructure/database/pool');

/**
 * Payments read-model service (Admin) — SQL chuyển nguyên văn từ
 * adminPaymentController (ARCH-016). Phần tạo giao dịch + webhook ZaloPay
 * chuyển ở PR payments/AI (paymentController giữ nguyên tới lúc đó).
 */

const SORTS = {
    newest: 'pt.created_at DESC, pt.id DESC',
    oldest: 'pt.created_at ASC, pt.id ASC',
    paid_newest: 'pt.paid_at DESC, pt.created_at DESC',
    paid_oldest: 'pt.paid_at ASC, pt.created_at ASC',
    amount_desc: 'pt.amount DESC, pt.created_at DESC',
    amount_asc: 'pt.amount ASC, pt.created_at DESC',
};

function getSortSql(sortKey) {
    return SORTS[sortKey] || null;
}

async function getSummaryRows() {
    const [[paymentRows], [subscriptionRows], [monthRows]] = await Promise.all([
        db.query(
            `SELECT
                COALESCE(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) AS success_revenue,
                COUNT(*) AS total_transactions,
                COALESCE(SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END), 0) AS success_transactions,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_transactions,
                COALESCE(SUM(CASE WHEN status IN ('failed', 'cancelled') THEN 1 ELSE 0 END), 0) AS failed_transactions
             FROM payment_transactions`
        ),
        db.query(
            `SELECT p.code, COUNT(*) AS total
             FROM user_subscriptions us
             JOIN subscription_plans p ON p.id = us.plan_id
             WHERE us.status = 'active'
               AND (us.expires_at IS NULL OR us.expires_at >= CURRENT_TIMESTAMP)
               AND p.code IN ('teacher_pro', 'organization')
             GROUP BY p.code`
        ),
        db.query(
            `SELECT
                COALESCE(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0) AS revenue_this_month,
                COUNT(*) AS transactions_this_month
             FROM payment_transactions
             WHERE created_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')`
        ),
    ]);

    return {
        payments: paymentRows[0] || {},
        subscriptionRows,
        month: monthRows[0] || {},
    };
}

async function listPayments({ status, provider, planCode, keyword, fromDate, toDate, orderBy, limit, offset }) {
    const conditions = [];
    const params = [];

    if (status) {
        conditions.push('pt.status = ?');
        params.push(status);
    }
    if (provider) {
        conditions.push('pt.provider = ?');
        params.push(provider);
    }
    if (planCode) {
        conditions.push('p.code = ?');
        params.push(planCode);
    }
    if (keyword) {
        const safeKeyword = `%${keyword.slice(0, 120)}%`;
        conditions.push('(u.name LIKE ? OR u.email LIKE ? OR pt.order_id LIKE ? OR pt.provider_transaction_id LIKE ?)');
        params.push(safeKeyword, safeKeyword, safeKeyword, safeKeyword);
    }
    if (fromDate) {
        conditions.push('pt.created_at >= ?');
        params.push(fromDate);
    }
    if (toDate) {
        conditions.push('pt.created_at <= ?');
        params.push(toDate);
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [countRows, paymentRows] = await Promise.all([
        db.query(
            `SELECT COUNT(*) AS total
             FROM payment_transactions pt
             JOIN users u ON u.id = pt.user_id
             JOIN subscription_plans p ON p.id = pt.plan_id
             ${whereSql}`,
            params
        ),
        db.query(
            `SELECT pt.id,
                    pt.user_id AS teacher_id,
                    u.name AS teacher_name,
                    u.email AS teacher_email,
                    u.avatar AS teacher_avatar,
                    p.name AS plan_name,
                    p.code AS plan_code,
                    pt.provider,
                    pt.amount,
                    pt.currency,
                    pt.status,
                    pt.order_id,
                    pt.provider_transaction_id,
                    pt.paid_at,
                    pt.created_at
             FROM payment_transactions pt
             JOIN users u ON u.id = pt.user_id
             JOIN subscription_plans p ON p.id = pt.plan_id
             ${whereSql}
             ORDER BY ${orderBy}
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        ),
    ]);

    return {
        total: Number(countRows[0][0]?.total || 0),
        rows: paymentRows[0],
    };
}

async function getPaymentDetail(paymentId) {
    const [rows] = await db.query(
        `SELECT pt.*,
                u.id AS teacher_id,
                u.name AS teacher_name,
                u.email AS teacher_email,
                u.status AS teacher_status,
                p.id AS plan_id,
                p.code AS plan_code,
                p.name AS plan_name,
                p.description AS plan_description,
                p.price_monthly,
                p.ai_credits_per_month,
                p.max_ai_questions_per_request
         FROM payment_transactions pt
         JOIN users u ON u.id = pt.user_id
         JOIN subscription_plans p ON p.id = pt.plan_id
         WHERE pt.id = ?
         LIMIT 1`,
        [paymentId]
    );

    const row = rows[0];
    if (!row) return null;

    const [[subscriptionRows], [creditRows]] = await Promise.all([
        db.query(
            `SELECT us.id,
                    us.status,
                    us.started_at,
                    us.expires_at,
                    us.created_at,
                    us.updated_at,
                    p.code AS plan_code,
                    p.name AS plan_name
             FROM user_subscriptions us
             JOIN subscription_plans p ON p.id = us.plan_id
             WHERE us.user_id = ?
             LIMIT 1`,
            [row.user_id]
        ),
        db.query(
            `SELECT id,
                    type,
                    amount,
                    balance_after,
                    reason,
                    reference_type,
                    reference_id,
                    metadata,
                    created_at
             FROM ai_credit_transactions
             WHERE user_id = ?
               AND reference_type = 'payment_transaction'
               AND reference_id = ?
             ORDER BY created_at DESC
             LIMIT 5`,
            [row.user_id, row.id]
        ),
    ]);

    return {
        row,
        subscription: subscriptionRows[0] || null,
        creditRows,
    };
}

module.exports = {
    getSortSql,
    getSummaryRows,
    listPayments,
    getPaymentDetail,
};
