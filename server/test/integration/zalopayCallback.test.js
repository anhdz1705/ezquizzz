const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
    after,
    afterEach,
    before,
    beforeEach,
    test,
} = require('node:test');
const { createTestPool } = require('../helpers/testDatabase');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');

const API_BASE_URL = process.env.TEST_API_BASE_URL;
const CALLBACK_KEY = process.env.ZALOPAY_KEY2;

let pool;
let fixture;
let plan;

before(async () => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    assert.ok(CALLBACK_KEY, 'ZALOPAY_KEY2 must be provided by the integration test runner.');
    pool = createTestPool();
    const [rows] = await pool.query(
        "SELECT id, code, price_monthly, ai_credits_per_month FROM subscription_plans WHERE code = 'teacher_pro' LIMIT 1"
    );
    plan = rows[0];
    assert.ok(plan, 'seeded teacher_pro plan must exist');
});

beforeEach(async () => {
    fixture = await createAuthorizationFixture(pool);
});

afterEach(async () => {
    // payment_transactions/user_subscriptions/ai_credit_* cascade khi xóa user.
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function insertPendingPayment(userId, amount) {
    const orderId = `zcb_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    await pool.query(
        `INSERT INTO payment_transactions
            (user_id, plan_id, provider, amount, currency, status, order_id, request_id)
         VALUES (?, ?, 'zalopay', ?, 'VND', 'pending', ?, ?)`,
        [userId, plan.id, amount, orderId, orderId]
    );
    return orderId;
}

function buildCallbackBody(data, mac) {
    const dataStr = JSON.stringify(data);
    return {
        data: dataStr,
        mac: mac !== undefined
            ? mac
            : crypto.createHmac('sha256', CALLBACK_KEY).update(dataStr, 'utf8').digest('hex'),
        type: 1,
    };
}

async function postCallback(body) {
    const response = await fetch(`${API_BASE_URL}/api/payments/zalopay/callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    assert.equal(response.status, 200, 'ZaloPay callback endpoint always answers HTTP 200');
    return response.json();
}

async function getPaymentRow(orderId) {
    const [rows] = await pool.query(
        'SELECT status, provider_transaction_id, paid_at FROM payment_transactions WHERE order_id = ? LIMIT 1',
        [orderId]
    );
    return rows[0] || null;
}

test('callback with a valid MAC settles the payment and activates the subscription', async () => {
    const amount = Math.round(Number(plan.price_monthly));
    const orderId = await insertPendingPayment(fixture.otherTeacherId, amount);
    const body = buildCallbackBody({
        app_trans_id: orderId,
        amount,
        zp_trans_id: '240726000001',
        status: 1,
    });

    const result = await postCallback(body);
    assert.equal(result.return_code, 1);
    assert.equal(result.return_message, 'success');

    const payment = await getPaymentRow(orderId);
    assert.equal(payment.status, 'success');
    assert.equal(payment.provider_transaction_id, '240726000001');
    assert.ok(payment.paid_at, 'paid_at must be stamped');

    const [subscriptions] = await pool.query(
        `SELECT plan_id, status FROM user_subscriptions
         WHERE user_id = ? AND plan_id = ? AND status = 'active'`,
        [fixture.otherTeacherId, plan.id]
    );
    assert.equal(subscriptions.length, 1, 'paid plan must be activated for the teacher');
});

test('callback with an invalid MAC is rejected and the payment stays pending', async () => {
    const amount = Math.round(Number(plan.price_monthly));
    const orderId = await insertPendingPayment(fixture.otherTeacherId, amount);
    const body = buildCallbackBody({
        app_trans_id: orderId,
        amount,
        zp_trans_id: '240726000002',
        status: 1,
    }, '0000000000000000000000000000000000000000000000000000000000000000');

    const result = await postCallback(body);
    assert.equal(result.return_code, -1);

    const payment = await getPaymentRow(orderId);
    assert.equal(payment.status, 'pending', 'a forged callback must not settle the payment');
});

test('callback with a mismatched amount marks the payment failed without activating anything', async () => {
    const amount = Math.round(Number(plan.price_monthly));
    const orderId = await insertPendingPayment(fixture.otherTeacherId, amount);
    const body = buildCallbackBody({
        app_trans_id: orderId,
        amount: amount + 1000,
        zp_trans_id: '240726000003',
        status: 1,
    });

    const result = await postCallback(body);
    assert.equal(result.return_code, 2, 'amount mismatch is a permanent rejection, not a retry');

    const payment = await getPaymentRow(orderId);
    assert.equal(payment.status, 'failed');

    const [subscriptions] = await pool.query(
        `SELECT id FROM user_subscriptions WHERE user_id = ? AND plan_id = ?`,
        [fixture.otherTeacherId, plan.id]
    );
    assert.equal(subscriptions.length, 0, 'no paid subscription may be created');
});

test('callback for an unknown order asks ZaloPay to retry', async () => {
    const body = buildCallbackBody({
        app_trans_id: 'zcb_khong_ton_tai',
        amount: 10000,
        zp_trans_id: '240726000004',
        status: 1,
    });

    const result = await postCallback(body);
    assert.equal(result.return_code, 0);
});

test('replaying a successful callback is idempotent', async () => {
    const amount = Math.round(Number(plan.price_monthly));
    const orderId = await insertPendingPayment(fixture.otherTeacherId, amount);
    const body = buildCallbackBody({
        app_trans_id: orderId,
        amount,
        zp_trans_id: '240726000005',
        status: 1,
    });

    const first = await postCallback(body);
    assert.equal(first.return_code, 1);
    const replay = await postCallback(body);
    assert.equal(replay.return_code, 1);

    const [subscriptions] = await pool.query(
        `SELECT id FROM user_subscriptions
         WHERE user_id = ? AND plan_id = ? AND status = 'active'`,
        [fixture.otherTeacherId, plan.id]
    );
    assert.equal(subscriptions.length, 1, 'replay must not create a second subscription');
});
