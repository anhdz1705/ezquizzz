const db = require('../db');
const subscriptionService = require('../services/subscriptionService');
const zalopayPaymentService = require('../services/zalopayPaymentService');

function safeJson(value) {
    try {
        return JSON.stringify(value);
    } catch {
        return JSON.stringify({ serializationError: true });
    }
}

function toNumber(value) {
    return Number(value || 0);
}

function toIso(value) {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function buildPlanFromPaymentRow(row = {}) {
    return {
        id: row.plan_id,
        code: row.plan_code,
        name: row.plan_name,
        description: row.plan_description || '',
        price_monthly: row.plan_price_monthly,
        ai_credits_per_month: row.plan_ai_credits_per_month,
        max_ai_questions_per_request: row.plan_max_ai_questions_per_request,
        max_quizzes: row.plan_max_quizzes,
        max_questions: row.plan_max_questions,
        max_public_practice_quizzes: row.plan_max_public_practice_quizzes,
        can_export_reports: row.plan_can_export_reports,
        can_use_advanced_anticheat: row.plan_can_use_advanced_anticheat,
        can_manage_organization: row.plan_can_manage_organization,
    };
}

function mapPayment(row = {}, subscription = null, extra = {}) {
    return {
        id: row.id,
        orderId: row.order_id,
        provider: row.provider,
        status: row.status,
        amount: toNumber(row.amount),
        currency: row.currency || 'VND',
        paymentUrl: row.payment_url || null,
        planCode: row.plan_code,
        planName: row.plan_name,
        aiCreditsGranted: Number(row.plan_ai_credits_per_month || 0),
        maxAiQuestionsPerRequest: Number(row.plan_max_ai_questions_per_request || 0),
        providerTransactionId: row.provider_transaction_id || null,
        paidAt: toIso(row.paid_at),
        createdAt: toIso(row.created_at),
        updatedAt: toIso(row.updated_at),
        subscription,
        ...extra,
    };
}

async function getPaymentRow(orderId, userId = null, connection = db, lock = false) {
    const params = [orderId];
    let userFilter = '';
    if (userId) {
        userFilter = 'AND pt.user_id = ?';
        params.push(userId);
    }

    const [rows] = await connection.query(
        `SELECT pt.*,
                p.code AS plan_code,
                p.name AS plan_name,
                p.description AS plan_description,
                p.price_monthly AS plan_price_monthly,
                p.ai_credits_per_month AS plan_ai_credits_per_month,
                p.max_ai_questions_per_request AS plan_max_ai_questions_per_request,
                p.max_quizzes AS plan_max_quizzes,
                p.max_questions AS plan_max_questions,
                p.max_public_practice_quizzes AS plan_max_public_practice_quizzes,
                p.can_export_reports AS plan_can_export_reports,
                p.can_use_advanced_anticheat AS plan_can_use_advanced_anticheat,
                p.can_manage_organization AS plan_can_manage_organization
         FROM payment_transactions pt
         JOIN subscription_plans p ON p.id = pt.plan_id
         WHERE pt.order_id = ?
           ${userFilter}
         LIMIT 1
         ${lock ? 'FOR UPDATE' : ''}`,
        params
    );

    return rows[0] || null;
}

async function insertPendingTransaction(userId, plan) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
        const orderId = zalopayPaymentService.createAppTransId();
        try {
            const [result] = await db.query(
                `INSERT INTO payment_transactions
                     (user_id, plan_id, provider, amount, currency, status, order_id, request_id)
                 VALUES (?, ?, 'zalopay', ?, 'VND', 'pending', ?, ?)`,
                [userId, plan.id, Number(plan.price_monthly || 0), orderId, orderId]
            );
            return {
                id: result.insertId,
                user_id: userId,
                plan_id: plan.id,
                amount: Number(plan.price_monthly || 0),
                order_id: orderId,
            };
        } catch (error) {
            if (error.code !== 'ER_DUP_ENTRY' || attempt === 2) throw error;
        }
    }
    throw new Error('Không thể tạo mã giao dịch thanh toán.');
}

function isSuccessfulCallbackData(data = {}) {
    if (data.status !== undefined) return Number(data.status) === 1;
    if (data.return_code !== undefined) return Number(data.return_code) === 1;
    if (data.msg_type !== undefined) return Number(data.msg_type) === 1;
    return Boolean(data.zp_trans_id);
}

function getProviderTransactionId(payload = {}) {
    return payload.zp_trans_id ? String(payload.zp_trans_id) : null;
}

async function applySuccessfulPayment(connection, paymentRow, providerPayload = {}, rawColumn = 'raw_callback', rawPayload = providerPayload) {
    const providerAmount = Math.round(Number(providerPayload.amount || 0));
    const expectedAmount = Math.round(Number(paymentRow.amount || 0));
    const planAmount = Math.round(Number(paymentRow.plan_price_monthly || 0));

    if (providerAmount !== expectedAmount || providerAmount !== planAmount) {
        await connection.query(
            `UPDATE payment_transactions
             SET status = 'failed',
                 ${rawColumn} = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [safeJson(rawPayload), paymentRow.id]
        );
        const error = new Error('Số tiền thanh toán không khớp với gói dịch vụ.');
        error.statusCode = 400;
        error.paymentStatusCommitted = true;
        throw error;
    }

    await connection.query(
        `UPDATE payment_transactions
         SET status = 'success',
             provider_transaction_id = COALESCE(?, provider_transaction_id),
             ${rawColumn} = ?,
             paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [getProviderTransactionId(providerPayload), safeJson(rawPayload), paymentRow.id]
    );

    return subscriptionService.activatePaidSubscription({
        userId: paymentRow.user_id,
        planId: paymentRow.plan_id,
        paymentTransactionId: paymentRow.id,
        connection,
        plan: buildPlanFromPaymentRow(paymentRow),
    });
}

async function refreshPendingPayment(orderId, userId) {
    const existing = await getPaymentRow(orderId, userId);
    if (!existing || existing.status !== 'pending') return null;

    const queryResponse = await zalopayPaymentService.queryZaloPayOrder(orderId);
    const returnCode = Number(queryResponse.return_code);

    if (returnCode === 3 || returnCode === 0) {
        return { queryResponse, changed: false };
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const paymentRow = await getPaymentRow(orderId, userId, connection, true);
        if (!paymentRow) {
            await connection.rollback();
            return { queryResponse, changed: false };
        }

        if (paymentRow.status === 'success') {
            await connection.commit();
            return { queryResponse, changed: false };
        }

        if (returnCode === 1) {
            const subscription = await applySuccessfulPayment(connection, paymentRow, queryResponse, 'raw_response', queryResponse);
            await connection.commit();
            return { queryResponse, changed: true, subscription };
        }

        await connection.query(
            `UPDATE payment_transactions
             SET status = 'failed',
                 raw_response = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [safeJson(queryResponse), paymentRow.id]
        );
        await connection.commit();
        return { queryResponse, changed: true };
    } catch (error) {
        if (error.paymentStatusCommitted) {
            await connection.commit();
            return { queryResponse, changed: true, error: error.message };
        }
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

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

exports.handleZaloPayCallback = async (req, res) => {
    let verified;
    try {
        verified = zalopayPaymentService.verifyZaloPayCallback(req.body || {});
    } catch (error) {
        return res.json({
            return_code: -1,
            return_message: error.message || 'mac not equal',
        });
    }

    const data = verified.data || {};
    const orderId = data.app_trans_id;
    if (!orderId) {
        return res.json({
            return_code: 0,
            return_message: 'Thiếu mã giao dịch.',
        });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const paymentRow = await getPaymentRow(orderId, null, connection, true);
        if (!paymentRow) {
            await connection.rollback();
            return res.json({
                return_code: 0,
                return_message: 'Không tìm thấy giao dịch.',
            });
        }

        if (paymentRow.status === 'success') {
            await connection.query(
                `UPDATE payment_transactions
                 SET raw_callback = ?,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [safeJson(req.body || {}), paymentRow.id]
            );
            await connection.commit();
            return res.json({
                return_code: 1,
                return_message: 'success',
            });
        }

        if (!isSuccessfulCallbackData(data)) {
            await connection.query(
                `UPDATE payment_transactions
                 SET status = 'failed',
                     raw_callback = ?,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [safeJson(req.body || {}), paymentRow.id]
            );
            await connection.commit();
            return res.json({
                return_code: 1,
                return_message: 'success',
            });
        }

        await applySuccessfulPayment(connection, paymentRow, data, 'raw_callback', req.body || {});
        await connection.commit();

        return res.json({
            return_code: 1,
            return_message: 'success',
        });
    } catch (error) {
        if (error.paymentStatusCommitted) {
            await connection.commit();
        } else {
            await connection.rollback();
        }
        console.error('ZaloPay callback processing error:', error.message);
        const shouldRetry = !error.statusCode || error.statusCode >= 500;
        return res.json({
            return_code: shouldRetry ? 0 : 2,
            return_message: error.message || 'callback processing error',
        });
    } finally {
        connection.release();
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
