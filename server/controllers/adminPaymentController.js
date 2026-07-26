const db = require('../db');

const PAYMENT_STATUSES = new Set(['pending', 'success', 'failed', 'cancelled']);
const SORTS = {
    newest: 'pt.created_at DESC, pt.id DESC',
    oldest: 'pt.created_at ASC, pt.id ASC',
    paid_newest: 'pt.paid_at DESC, pt.created_at DESC',
    paid_oldest: 'pt.paid_at ASC, pt.created_at ASC',
    amount_desc: 'pt.amount DESC, pt.created_at DESC',
    amount_asc: 'pt.amount ASC, pt.created_at DESC',
};
const DEFAULT_LIMIT = 15;
const MAX_LIMIT = 100;

function getPublicAvatarUrl(req, avatarUrl) {
    if (!avatarUrl) return null;
    if (/^https?:\/\//i.test(avatarUrl)) return avatarUrl;
    const baseUrl = req ? `${req.protocol}://${req.get('host')}` : '';
    return baseUrl ? `${baseUrl}${avatarUrl}` : avatarUrl;
}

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
        return value;
    }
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

function getStatusFilter(value) {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized || normalized === 'all') return null;
    if (!PAYMENT_STATUSES.has(normalized)) {
        const error = new Error('Trạng thái thanh toán không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }
    return normalized;
}

function getSafeSlugFilter(value, label) {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized || normalized === 'all') return null;
    if (!/^[a-z0-9_-]{1,50}$/.test(normalized)) {
        const error = new Error(`${label} không hợp lệ.`);
        error.statusCode = 400;
        throw error;
    }
    return normalized;
}

function getSort(value) {
    const normalized = String(value || 'newest').trim().toLowerCase();
    if (!SORTS[normalized]) {
        const error = new Error('Kiểu sắp xếp không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }
    return SORTS[normalized];
}

function getPaymentConditions(query = {}) {
    const conditions = [];
    const params = [];
    const status = getStatusFilter(query.status);
    const provider = getSafeSlugFilter(query.provider, 'Provider thanh toán');
    const planCode = getSafeSlugFilter(query.planCode, 'Mã gói');
    const keyword = String(query.keyword || '').trim();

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
    addDateFilters(conditions, params, query, 'pt.created_at');

    return {
        whereSql: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
        params,
    };
}

function mapPaymentRow(req, row = {}) {
    return {
        id: row.id,
        teacherId: row.teacher_id,
        teacherName: row.teacher_name || 'Không có dữ liệu',
        teacherEmail: row.teacher_email || '',
        teacherAvatar: getPublicAvatarUrl(req, row.teacher_avatar),
        planName: row.plan_name || 'Không có dữ liệu',
        planCode: row.plan_code || null,
        provider: row.provider || 'zalopay',
        amount: toNumber(row.amount),
        currency: row.currency || 'VND',
        status: row.status || 'pending',
        orderId: row.order_id,
        providerTransactionId: row.provider_transaction_id || null,
        paidAt: toIso(row.paid_at),
        createdAt: toIso(row.created_at),
    };
}

function mapCreditGrant(row = {}) {
    if (!row.id) return null;
    return {
        id: row.id,
        type: row.type,
        amount: toNumber(row.amount),
        balanceAfter: toNumber(row.balance_after),
        reason: row.reason || '',
        referenceType: row.reference_type || null,
        referenceId: row.reference_id || null,
        metadata: parseJson(row.metadata),
        createdAt: toIso(row.created_at),
    };
}

exports.getPaymentSummary = async (req, res, next) => {
    try {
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

        const payments = paymentRows[0] || {};
        const month = monthRows[0] || {};
        const subscriptionCounts = subscriptionRows.reduce((acc, row) => {
            acc[row.code] = toNumber(row.total);
            return acc;
        }, {});
        const successRevenue = toNumber(payments.success_revenue);

        res.json({
            success: true,
            summary: {
                totalRevenue: successRevenue,
                successRevenue,
                totalTransactions: toNumber(payments.total_transactions),
                successTransactions: toNumber(payments.success_transactions),
                pendingTransactions: toNumber(payments.pending_transactions),
                failedTransactions: toNumber(payments.failed_transactions),
                teacherProSubscriptions: subscriptionCounts.teacher_pro || 0,
                organizationSubscriptions: subscriptionCounts.organization || 0,
                revenueThisMonth: toNumber(month.revenue_this_month),
                transactionsThisMonth: toNumber(month.transactions_this_month),
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getPayments = async (req, res, next) => {
    try {
        const { page, limit, offset } = parsePagination(req.query);
        const orderBy = getSort(req.query.sort);
        const { whereSql, params } = getPaymentConditions(req.query);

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

        const total = toNumber(countRows[0][0]?.total);
        res.json({
            success: true,
            payments: paymentRows[0].map((row) => mapPaymentRow(req, row)),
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

exports.getPaymentDetail = async (req, res, next) => {
    try {
        const paymentId = Number.parseInt(req.params.id, 10);
        if (!Number.isInteger(paymentId) || paymentId < 1) {
            return res.status(400).json({ success: false, message: 'Mã giao dịch không hợp lệ.' });
        }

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
        if (!row) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy giao dịch thanh toán.' });
        }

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

        const subscription = subscriptionRows[0] || null;

        res.json({
            success: true,
            payment: {
                id: row.id,
                provider: row.provider || 'zalopay',
                amount: toNumber(row.amount),
                currency: row.currency || 'VND',
                status: row.status || 'pending',
                orderId: row.order_id,
                requestId: row.request_id || null,
                providerTransactionId: row.provider_transaction_id || null,
                paymentUrl: row.payment_url || null,
                redirectUrl: row.redirect_url || null,
                callbackUrl: row.callback_url || null,
                paidAt: toIso(row.paid_at),
                createdAt: toIso(row.created_at),
                updatedAt: toIso(row.updated_at),
                rawRequest: parseJson(row.raw_request),
                rawResponse: parseJson(row.raw_response),
                rawCallback: parseJson(row.raw_callback),
            },
            teacher: {
                id: row.teacher_id,
                name: row.teacher_name || 'Không có dữ liệu',
                email: row.teacher_email || '',
                status: row.teacher_status || '',
            },
            plan: {
                id: row.plan_id,
                code: row.plan_code,
                name: row.plan_name,
                description: row.plan_description || '',
                priceMonthly: toNumber(row.price_monthly),
                aiCreditsPerMonth: toNumber(row.ai_credits_per_month),
                maxAiQuestionsPerRequest: toNumber(row.max_ai_questions_per_request),
            },
            subscriptionActivated: subscription ? {
                id: subscription.id,
                status: subscription.status,
                planCode: subscription.plan_code,
                planName: subscription.plan_name,
                startedAt: toIso(subscription.started_at),
                expiresAt: toIso(subscription.expires_at),
                createdAt: toIso(subscription.created_at),
                updatedAt: toIso(subscription.updated_at),
            } : null,
            creditGrants: creditRows.map(mapCreditGrant).filter(Boolean),
        });
    } catch (error) {
        next(error);
    }
};
