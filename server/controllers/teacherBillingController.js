const db = require('../db');
const subscriptionService = require('../services/subscriptionService');

const PAYMENT_STATUSES = new Set(['pending', 'success', 'failed', 'cancelled']);
const CREDIT_TYPES = new Set(['grant', 'consume', 'refund', 'adjustment']);
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

function toNumber(value) {
    return Number(value || 0);
}

function toIso(value) {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function parseJson(value) {
    if (!value) return null;
    if (typeof value === 'object') return value;
    try {
        return JSON.parse(value);
    } catch {
        return null;
    }
}

function cleanMetadataSummary(value) {
    const metadata = parseJson(value);
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;

    const summary = {};
    ['planCode', 'planId', 'source', 'questionCount', 'generatedCount', 'provider', 'model'].forEach((key) => {
        if (metadata[key] !== undefined && metadata[key] !== null && metadata[key] !== '') {
            summary[key] = metadata[key];
        }
    });
    return Object.keys(summary).length ? summary : null;
}

function parsePagination(query = {}) {
    const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    return {
        page,
        limit,
        offset: (page - 1) * limit,
    };
}

function parseDate(value, endOfDay = false) {
    if (!value) return null;
    const raw = String(value).trim();
    if (!raw) return null;

    let date;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        date = new Date(`${raw}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`);
    } else {
        date = new Date(raw);
    }

    if (Number.isNaN(date.getTime())) {
        const error = new Error('Khoảng thời gian lọc không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }
    return date;
}

function addDateFilters(conditions, params, query, columnName) {
    const fromDate = parseDate(query.fromDate, false);
    const toDate = parseDate(query.toDate, true);
    if (fromDate && toDate && fromDate > toDate) {
        const error = new Error('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
        error.statusCode = 400;
        throw error;
    }
    if (fromDate) {
        conditions.push(`${columnName} >= ?`);
        params.push(fromDate);
    }
    if (toDate) {
        conditions.push(`${columnName} <= ?`);
        params.push(toDate);
    }
}

function getOptionalEnum(value, allowedValues, label) {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized || normalized === 'all') return null;
    if (!allowedValues.has(normalized)) {
        const error = new Error(`${label} không hợp lệ.`);
        error.statusCode = 400;
        throw error;
    }
    return normalized;
}

function getProviderFilter(value) {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized || normalized === 'all') return null;
    if (!/^[a-z0-9_-]{1,30}$/.test(normalized)) {
        const error = new Error('Provider thanh toán không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }
    return normalized;
}

function mapPayment(row = {}) {
    return {
        id: row.id,
        orderId: row.order_id,
        provider: row.provider || 'zalopay',
        planName: row.plan_name || 'Không có dữ liệu',
        planCode: row.plan_code || null,
        amount: toNumber(row.amount),
        currency: row.currency || 'VND',
        status: row.status || 'pending',
        paidAt: toIso(row.paid_at),
        createdAt: toIso(row.created_at),
        providerTransactionId: row.provider_transaction_id || null,
    };
}

function mapCreditTransaction(row = {}) {
    return {
        id: row.id,
        type: row.type,
        amount: toNumber(row.amount),
        balanceAfter: toNumber(row.balance_after),
        reason: row.reason || '',
        referenceType: row.reference_type || null,
        referenceId: row.reference_id || null,
        createdAt: toIso(row.created_at),
        metadataSummary: cleanMetadataSummary(row.metadata),
    };
}

exports.getBillingOverview = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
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

        const row = subscriptionRows[0] || {};
        const payment = paymentRows[0] || {};
        const monthlyQuota = toNumber(row.monthly_quota);
        const remainingCredits = toNumber(row.remaining_credits);
        const usedCredits = row.used_credits === null || row.used_credits === undefined
            ? Math.max(monthlyQuota - remainingCredits, 0)
            : toNumber(row.used_credits);

        res.json({
            success: true,
            overview: {
                currentPlan: {
                    code: row.plan_code || 'free',
                    name: row.plan_name || 'Free',
                    priceMonthly: toNumber(row.price_monthly),
                    startedAt: toIso(row.started_at),
                    expiresAt: toIso(row.expires_at),
                    status: row.subscription_status || 'active',
                },
                aiCredits: {
                    monthlyQuota,
                    remainingCredits,
                    bonusCredits: toNumber(row.bonus_credits),
                    usedCredits,
                    periodStart: toIso(row.period_start),
                    periodEnd: toIso(row.period_end),
                },
                paymentSummary: {
                    totalPaid: toNumber(payment.total_paid),
                    successPayments: toNumber(payment.success_payments),
                    pendingPayments: toNumber(payment.pending_payments),
                    failedPayments: toNumber(payment.failed_payments),
                },
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getPaymentHistory = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const status = getOptionalEnum(req.query.status, PAYMENT_STATUSES, 'Trạng thái thanh toán');
        const provider = getProviderFilter(req.query.provider);
        const { page, limit, offset } = parsePagination(req.query);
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
        addDateFilters(conditions, params, req.query, 'pt.created_at');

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

        const total = toNumber(countRows[0][0]?.total);
        res.json({
            success: true,
            payments: paymentRows[0].map(mapPayment),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(Math.ceil(total / limit), 1),
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getCreditHistory = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const type = getOptionalEnum(req.query.type, CREDIT_TYPES, 'Loại giao dịch AI Credits');
        const { page, limit, offset } = parsePagination(req.query);
        const conditions = ['tx.user_id = ?'];
        const params = [teacherId];

        if (type) {
            conditions.push('tx.type = ?');
            params.push(type);
        }
        addDateFilters(conditions, params, req.query, 'tx.created_at');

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

        const total = toNumber(countRows[0][0]?.total);
        res.json({
            success: true,
            credits: creditRows[0].map(mapCreditTransaction),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(Math.ceil(total / limit), 1),
            },
        });
    } catch (error) {
        next(error);
    }
};
