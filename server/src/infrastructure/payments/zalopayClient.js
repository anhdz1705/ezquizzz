const crypto = require('crypto');
const http = require('http');
const https = require('https');
const db = require('../database/pool');

const DEFAULT_CREATE_ENDPOINT = 'https://sb-openapi.zalopay.vn/v2/create';
const DEFAULT_QUERY_ENDPOINT = 'https://sb-openapi.zalopay.vn/v2/query';
const DEFAULT_CALLBACK_URL = 'http://localhost:5000/api/payments/zalopay/callback';
const DEFAULT_REDIRECT_URL = 'http://localhost:5173/teacher/payment/result';

function getZaloPayConfig() {
    return {
        appId: Number(process.env.ZALOPAY_APP_ID || 2554),
        key1: process.env.ZALOPAY_KEY1 || '',
        key2: process.env.ZALOPAY_KEY2 || '',
        createEndpoint: process.env.ZALOPAY_CREATE_ORDER_ENDPOINT || DEFAULT_CREATE_ENDPOINT,
        queryEndpoint: process.env.ZALOPAY_QUERY_ENDPOINT || DEFAULT_QUERY_ENDPOINT,
        callbackUrl: process.env.ZALOPAY_CALLBACK_URL || DEFAULT_CALLBACK_URL,
        redirectUrl: process.env.ZALOPAY_REDIRECT_URL || DEFAULT_REDIRECT_URL,
    };
}

function requireConfig(config, fields) {
    const missing = fields.filter((field) => {
        const value = config[field];
        if (!value) return true;
        return /^your[_-]/i.test(String(value).trim());
    });
    if (missing.length) {
        const error = new Error(`Thiếu cấu hình ZaloPay: ${missing.join(', ')}.`);
        error.statusCode = 500;
        throw error;
    }
}

function sign(value, key) {
    return crypto.createHmac('sha256', key).update(String(value), 'utf8').digest('hex');
}

function safeJson(value) {
    try {
        return JSON.stringify(value);
    } catch {
        return JSON.stringify({ serializationError: true });
    }
}

function timingSafeEqualString(a = '', b = '') {
    const left = Buffer.from(String(a), 'utf8');
    const right = Buffer.from(String(b), 'utf8');
    if (left.length !== right.length) return false;
    return crypto.timingSafeEqual(left, right);
}

function appendQueryParams(url, params = {}) {
    const parsed = new URL(url);
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            parsed.searchParams.set(key, String(value));
        }
    });
    return parsed.toString();
}

function postFormWithNode(url, fields) {
    return new Promise((resolve, reject) => {
        const endpoint = new URL(url);
        const body = new URLSearchParams();
        Object.entries(fields).forEach(([key, value]) => {
            if (value !== undefined && value !== null) body.append(key, String(value));
        });

        const transport = endpoint.protocol === 'http:' ? http : https;
        const request = transport.request({
            method: 'POST',
            protocol: endpoint.protocol,
            hostname: endpoint.hostname,
            port: endpoint.port,
            path: `${endpoint.pathname}${endpoint.search}`,
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Content-Length': Buffer.byteLength(body.toString()),
            },
        }, (response) => {
            const chunks = [];
            response.on('data', (chunk) => chunks.push(chunk));
            response.on('end', () => {
                const text = Buffer.concat(chunks).toString('utf8');
                try {
                    resolve(JSON.parse(text || '{}'));
                } catch (error) {
                    reject(new Error(`ZaloPay trả về dữ liệu không hợp lệ: ${error.message}`));
                }
            });
        });

        request.on('error', reject);
        request.write(body.toString());
        request.end();
    });
}

async function postForm(url, fields) {
    if (typeof fetch === 'function') {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams(Object.entries(fields).map(([key, value]) => [key, String(value ?? '')])),
        });
        const text = await response.text();
        let data = {};
        try {
            data = JSON.parse(text || '{}');
        } catch (error) {
            throw new Error(`ZaloPay trả về dữ liệu không hợp lệ: ${error.message}`);
        }
        if (!response.ok) {
            const error = new Error(data.return_message || data.message || 'Không thể kết nối ZaloPay.');
            error.statusCode = 502;
            error.response = data;
            throw error;
        }
        return data;
    }

    return postFormWithNode(url, fields);
}

function formatVietnamDatePrefix(date = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: '2-digit',
        month: '2-digit',
        day: '2-digit',
    });
    const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
    return `${parts.year}${parts.month}${parts.day}`;
}

function createAppTransId() {
    const prefix = formatVietnamDatePrefix();
    const timePart = Date.now().toString(36).slice(-8);
    const randomPart = crypto.randomBytes(3).toString('hex');
    return `${prefix}_ezq_${timePart}_${randomPart}`;
}

function normalizeAmount(value) {
    return Math.round(Number(value || 0));
}

async function createZaloPayOrder({ user, plan, transaction }) {
    const config = getZaloPayConfig();
    requireConfig(config, ['appId', 'key1', 'createEndpoint']);

    const amount = normalizeAmount(transaction.amount || plan.price_monthly || plan.priceMonthly);
    const redirectUrl = appendQueryParams(config.redirectUrl, {
        orderId: transaction.order_id || transaction.orderId,
        app_trans_id: transaction.order_id || transaction.orderId,
    });
    const embedData = JSON.stringify({
        redirecturl: redirectUrl,
        merchantinfo: JSON.stringify({
            transactionId: transaction.id,
            userId: user.id,
            planCode: plan.code,
            provider: 'zalopay',
        }),
    });
    const item = JSON.stringify([{
        itemid: plan.code,
        itemname: plan.name,
        itemprice: amount,
        itemquantity: 1,
    }]);
    const appUser = String(user.email || user.name || `teacher_${user.id}`).slice(0, 50);
    const orderId = transaction.order_id || transaction.orderId;
    const userLabel = user.name ? `${user.name} (${user.email || user.id})` : (user.email || `GV #${user.id}`);
    const order = {
        app_id: config.appId,
        app_user: appUser || `teacher_${user.id}`,
        app_trans_id: orderId,
        app_time: Date.now(),
        amount,
        item,
        embed_data: embedData,
        description: `EZQuizzz - ${plan.name} - ${userLabel} - ${orderId}`.slice(0, 256),
        callback_url: config.callbackUrl,
        bank_code: '',
        title: `EZQuizzz ${plan.name} - ${orderId}`.slice(0, 100),
    };

    const hmacInput = [
        order.app_id,
        order.app_trans_id,
        order.app_user,
        order.amount,
        order.app_time,
        order.embed_data,
        order.item,
    ].join('|');
    order.mac = sign(hmacInput, config.key1);

    await db.query(
        `UPDATE payment_transactions
         SET raw_request = ?,
             callback_url = ?,
             redirect_url = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [safeJson(order), config.callbackUrl, redirectUrl, transaction.id]
    );

    let response;
    try {
        response = await postForm(config.createEndpoint, order);
    } catch (error) {
        await db.query(
            `UPDATE payment_transactions
             SET status = 'failed',
                 raw_response = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [safeJson({ error: error.message, response: error.response || null }), transaction.id]
        );
        throw error;
    }

    const paymentUrl = response.order_url || response.payment_url || response.orderUrl || null;
    const providerTransactionId = response.zp_trans_token || response.order_token || null;

    await db.query(
        `UPDATE payment_transactions
         SET raw_response = ?,
             payment_url = ?,
             provider_transaction_id = COALESCE(?, provider_transaction_id),
             status = CASE WHEN ? = 1 THEN status ELSE 'failed' END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [safeJson(response), paymentUrl, providerTransactionId, Number(response.return_code), transaction.id]
    );

    if (Number(response.return_code) !== 1 || !paymentUrl) {
        const error = new Error(response.return_message || response.sub_return_message || 'Không thể tạo thanh toán ZaloPay.');
        error.statusCode = 502;
        error.response = response;
        throw error;
    }

    return {
        request: order,
        response,
        paymentUrl,
        redirectUrl,
        callbackUrl: config.callbackUrl,
        qrCode: response.qr_code || null,
    };
}

function verifyZaloPayCallback(payload = {}) {
    const config = getZaloPayConfig();
    requireConfig(config, ['key2']);

    const dataStr = payload.data;
    const requestMac = payload.mac;
    if (!dataStr || !requestMac) {
        const error = new Error('Callback ZaloPay thiếu dữ liệu xác thực.');
        error.statusCode = 400;
        throw error;
    }

    const expectedMac = sign(dataStr, config.key2);
    if (!timingSafeEqualString(requestMac, expectedMac)) {
        const error = new Error('MAC callback ZaloPay không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    let data;
    try {
        data = JSON.parse(dataStr);
    } catch {
        const error = new Error('Dữ liệu callback ZaloPay không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    return {
        valid: true,
        data,
        dataStr,
        mac: requestMac,
        type: payload.type,
        raw: payload,
    };
}

async function queryZaloPayOrder(appTransId) {
    const config = getZaloPayConfig();
    requireConfig(config, ['appId', 'key1', 'queryEndpoint']);

    const mac = sign(`${config.appId}|${appTransId}|${config.key1}`, config.key1);
    return postForm(config.queryEndpoint, {
        app_id: config.appId,
        app_trans_id: appTransId,
        mac,
    });
}

module.exports = {
    createAppTransId,
    createZaloPayOrder,
    verifyZaloPayCallback,
    queryZaloPayOrder,
    sign,
    getZaloPayConfig,
};
