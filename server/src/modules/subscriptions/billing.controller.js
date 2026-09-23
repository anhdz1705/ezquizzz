const billingService = require('./billing.service');
const { reconcilePendingPaymentsForUser } = require('../payments/checkout.service');

// HTTP shell — parse/validate filter + map response; message tiếng Việt và
// shape response giữ nguyên văn từ teacherBillingController cũ.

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

function parseDateRange(query) {
    const fromDate = parseDate(query.fromDate, false);
    const toDate = parseDate(query.toDate, true);
    if (fromDate && toDate && fromDate > toDate) {
        const error = new Error('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
        error.statusCode = 400;
        throw error;
    }
    return { fromDate, toDate };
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
        await reconcilePendingPaymentsForUser(teacherId);
        const { subscriptionRow: row, paymentRow: payment } = await billingService.getOverviewRows(teacherId);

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
                    expiresAt: (row.plan_code === 'free' || !row.plan_code) ? null : toIso(row.expires_at),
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
        const { fromDate, toDate } = parseDateRange(req.query);

        const { rows, total } = await billingService.listPaymentHistory(teacherId, {
            status, provider, fromDate, toDate, limit, offset,
        });

        res.json({
            success: true,
            payments: rows.map(mapPayment),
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
        const { fromDate, toDate } = parseDateRange(req.query);

        const { rows, total } = await billingService.listCreditHistory(teacherId, {
            type, fromDate, toDate, limit, offset,
        });

        res.json({
            success: true,
            credits: rows.map(mapCreditTransaction),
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
