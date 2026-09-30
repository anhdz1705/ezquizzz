const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
    after,
    before,
    test,
} = require('node:test');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');
const { createTestPool } = require('../helpers/testDatabase');

const API_BASE_URL = process.env.TEST_API_BASE_URL;
let pool;
let applicationPool;

before(() => {
    assert.ok(API_BASE_URL, 'Run through npm run test:integration.');
    pool = createTestPool();
    applicationPool = require('../../src/infrastructure/database/pool');
});

after(async () => {
    if (pool) await pool.end();
    if (applicationPool) await applicationPool.closeDatabasePool();
});

async function api(pathname, token, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method: options.method || 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    let body = text;
    try {
        body = text ? JSON.parse(text) : null;
    } catch {
        // CSV and other non-JSON responses stay as text.
    }
    return { response, body };
}

test('question CRUD and report CSV export work end to end', async () => {
    const fixture = await createAuthorizationFixture(pool);
    let questionId;
    try {
        const created = await api('/api/teacher/questions', fixture.teacherToken, {
            method: 'POST',
            body: {
                content: 'OPS question before update?',
                category_id: fixture.categoryId,
                topic: 'OPS',
                difficulty: 'easy',
                explanation: 'Initial explanation',
                options: [
                    { option_text: 'Correct', is_correct: true },
                    { option_text: 'Incorrect', is_correct: false },
                ],
            },
        });
        assert.equal(created.response.status, 201, JSON.stringify(created.body));

        questionId = created.body.questionId;
        const updated = await api(`/api/teacher/questions/${questionId}`, fixture.teacherToken, {
            method: 'PATCH',
            body: {
                content: 'OPS question after update?',
                category_id: fixture.categoryId,
                topic: 'Operations',
                difficulty: 'medium',
                explanation: 'Updated explanation',
                options: [
                    { option_text: 'Yes', is_correct: true },
                    { option_text: 'No', is_correct: false },
                ],
            },
        });
        assert.equal(updated.response.status, 200);
        const detail = await api(`/api/teacher/questions/${questionId}`, fixture.teacherToken);
        assert.equal(detail.body.data.content, 'OPS question after update?');
        assert.equal(detail.body.data.options.length, 2);

        await pool.query(
            `INSERT INTO quiz_attempts
                (user_id, quiz_id, submitted_at, score, total_questions,
                 correct_answers, time_taken_seconds, status, result)
             VALUES (?, ?, UTC_TIMESTAMP(3), 100, 2, 2, 30, 'submitted', 'passed')`,
            [fixture.studentId, fixture.quizId]
        );
        const [[exportPlan]] = await pool.query(
            `SELECT id FROM subscription_plans
             WHERE can_export_reports = TRUE AND is_active = TRUE
             ORDER BY price_monthly ASC LIMIT 1`
        );
        await pool.query(
            `INSERT INTO user_subscriptions (user_id, plan_id, status, expires_at)
             VALUES (?, ?, 'active', DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 1 MONTH))
             ON CONFLICT (user_id) DO UPDATE SET
                plan_id = EXCLUDED.plan_id,
                status = 'active',
                expires_at = EXCLUDED.expires_at`,
            [fixture.teacherId, exportPlan.id]
        );

        const report = await api(
            `/api/teacher/reports/${fixture.quizId}/export`,
            fixture.teacherToken
        );
        assert.equal(report.response.status, 200, String(report.body));
        assert.match(report.response.headers.get('content-type'), /text\/csv/);
        assert.match(report.response.headers.get('content-disposition'), /attachment/);
        assert.match(report.body, /attempt_id,student_name,student_email/);

        const removed = await api(`/api/teacher/questions/${questionId}`, fixture.teacherToken, {
            method: 'DELETE',
            body: {},
        });
        assert.equal(removed.response.status, 200);
        const [[archived]] = await pool.query(
            'SELECT status FROM questions WHERE id = ?',
            [questionId]
        );
        assert.equal(archived.status, 'inactive');
    } finally {
        if (questionId) {
            await pool.query('DELETE FROM questions WHERE id = ?', [questionId]);
        }
        await cleanupAuthorizationFixture(pool, fixture);
    }
});

test('community review create, update, list and delete flow is covered', async () => {
    const fixture = await createAuthorizationFixture(pool);
    try {
        await pool.query(
            `UPDATE quizzes
             SET quiz_type = 'practice',
                 access_type = 'public',
                 community_status = 'approved',
                 community_version = 1,
                 status = 'published'
             WHERE id = ?`,
            [fixture.quizId]
        );
        const [attempt] = await pool.query(
            `INSERT INTO quiz_attempts
                (user_id, quiz_id, quiz_version, submitted_at, score,
                 total_questions, correct_answers, status, result)
             VALUES (?, ?, 1, UTC_TIMESTAMP(3), 100, 2, 2, 'submitted', 'passed')`,
            [fixture.studentId, fixture.quizId]
        );
        assert.ok(attempt.insertId);

        const created = await api(
            `/api/student-dashboard/practice-quizzes/${fixture.quizId}/review`,
            fixture.token,
            { method: 'PUT', body: { rating: 5, comment: 'Rất hữu ích.' } }
        );
        assert.equal(created.response.status, 200, JSON.stringify(created.body));
        assert.equal(created.body.data.myReview.rating, 5);

        const updated = await api(
            `/api/student-dashboard/practice-quizzes/${fixture.quizId}/review`,
            fixture.token,
            { method: 'PUT', body: { rating: 4, comment: 'Đã cập nhật.' } }
        );
        assert.equal(updated.response.status, 200);
        assert.equal(updated.body.data.myReview.rating, 4);

        const listed = await api(
            `/api/student-dashboard/practice-quizzes/${fixture.quizId}/reviews`,
            fixture.token
        );
        assert.equal(listed.response.status, 200);
        assert.equal(listed.body.data.summary.reviewCount, 1);

        const removed = await api(
            `/api/student-dashboard/practice-quizzes/${fixture.quizId}/review`,
            fixture.token,
            { method: 'DELETE', body: {} }
        );
        assert.equal(removed.response.status, 200);
        const [[count]] = await pool.query(
            'SELECT COUNT(*) AS total FROM community_quiz_reviews WHERE quiz_id = ?',
            [fixture.quizId]
        );
        assert.equal(Number(count.total), 0);
    } finally {
        await cleanupAuthorizationFixture(pool, fixture);
    }
});

test('refreshPendingPayment persists a provider-declined result', async () => {
    const fixture = await createAuthorizationFixture(pool);
    const zalopayClient = require('../../src/infrastructure/payments/zalopayClient');
    const originalQuery = zalopayClient.queryZaloPayOrder;
    const orderId = `ops-refresh-${crypto.randomUUID()}`;
    try {
        const [[plan]] = await pool.query(
            'SELECT id, price_monthly FROM subscription_plans ORDER BY id LIMIT 1'
        );
        await pool.query(
            `INSERT INTO payment_transactions
                (user_id, plan_id, provider, amount, status, order_id)
             VALUES (?, ?, 'zalopay', ?, 'pending', ?)`,
            [fixture.teacherId, plan.id, plan.price_monthly, orderId]
        );
        zalopayClient.queryZaloPayOrder = async receivedOrderId => {
            assert.equal(receivedOrderId, orderId);
            return { return_code: 2, return_message: 'declined' };
        };

        const { refreshPendingPayment } = require('../../src/modules/payments/checkout.service');
        const result = await refreshPendingPayment(orderId, fixture.teacherId);
        assert.equal(result.changed, true);
        const [[payment]] = await pool.query(
            'SELECT status, raw_response FROM payment_transactions WHERE order_id = ?',
            [orderId]
        );
        assert.equal(payment.status, 'failed');
        assert.match(payment.raw_response, /declined/);
    } finally {
        zalopayClient.queryZaloPayOrder = originalQuery;
        await cleanupAuthorizationFixture(pool, fixture);
    }
});
