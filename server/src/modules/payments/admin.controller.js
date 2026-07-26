const paymentsService = require('./payments.service');

// HTTP shell cho Admin payments — parse/validate + mapping; message tiếng Việt
// và shape response giữ nguyên văn từ adminPaymentController cũ.

const PAYMENT_STATUSES = new Set(['pending', 'success', 'failed', 'cancelled']);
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
    const orderBy = paymentsService.getSortSql(normalized);
    if (!orderBy) {
        const error = new Error('Kiểu sắp xếp không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }
    return orderBy;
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
        const { payments, subscriptionRows, month } = await paymentsService.getSummaryRows();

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
        const status = getStatusFilter(req.query.status);
        const provider = getSafeSlugFilter(req.query.provider, 'Provider thanh toán');
        const planCode = getSafeSlugFilter(req.query.planCode, 'Mã gói');
        const keyword = String(req.query.keyword || '').trim();
        const { fromDate, toDate } = parseDateRange(req.query);

        const { rows, total } = await paymentsService.listPayments({
            status, provider, planCode, keyword, fromDate, toDate, orderBy, limit, offset,
        });

        res.json({
            success: true,
            payments: rows.map((row) => mapPaymentRow(req, row)),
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

        const detail = await paymentsService.getPaymentDetail(paymentId);
        if (!detail) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy giao dịch thanh toán.' });
        }

        const { row, subscription, creditRows } = detail;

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
