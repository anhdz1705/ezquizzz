const assert = require('node:assert/strict');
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
const { MIGRATIONS } = require('../../database/migrations/manifest');

const API_BASE_URL = process.env.TEST_API_BASE_URL;

let pool;
let fixture;

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
});

beforeEach(async () => {
    fixture = await createAuthorizationFixture(pool);
});

afterEach(async () => {
    // Billing rows (user_subscriptions, ai_credit_*) cascade on user deletion,
    // which cleanupAuthorizationFixture already performs.
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function getJson(pathname, token) {
    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json();
    return { response, body };
}

test('migration ledger provisions the billing tables in the test database', async () => {
    const [tables] = await pool.query(
        `SELECT table_name AS tableName
         FROM information_schema.tables
         WHERE table_schema = DATABASE()
           AND table_name IN (
               'subscription_plans', 'user_subscriptions', 'ai_credit_balances',
               'ai_credit_transactions', 'payment_transactions', 'schema_migrations'
           )`
    );
    const found = tables.map((row) => row.tableName).sort();
    assert.deepEqual(found, [
        'ai_credit_balances',
        'ai_credit_transactions',
        'payment_transactions',
        'schema_migrations',
        'subscription_plans',
        'user_subscriptions',
    ]);

    const [ledgerRows] = await pool.query(
        "SELECT status, COUNT(*) AS total FROM schema_migrations GROUP BY status ORDER BY status"
    );
    const byStatus = Object.fromEntries(ledgerRows.map((row) => [row.status, Number(row.total)]));
    // Suy ra kỳ vọng từ chính manifest thay vì hardcode, để mỗi migration mới
    // không phải sửa test này — điều vốn dễ bị làm qua loa cho "hết đỏ".
    const expectedApplied = MIGRATIONS.filter((entry) => !entry.inSchemaSnapshot).length;
    const expectedBaselined = MIGRATIONS.length - expectedApplied;
    assert.equal(byStatus.applied, expectedApplied, 'non-snapshot migrations must execute');
    assert.equal(byStatus.baselined, expectedBaselined, 'snapshot-covered migrations must be baselined, not re-run');
});

test('subscription plans endpoint returns the three seeded plans', async () => {
    const { response, body } = await getJson('/api/teacher/subscription/plans', fixture.otherTeacherToken);
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    const codes = body.plans.map((plan) => plan.code).sort();
    assert.deepEqual(codes, ['free', 'organization', 'teacher_pro']);
});

test('subscription/me auto-provisions a free subscription with AI credits', async () => {
    const { response, body } = await getJson('/api/teacher/subscription/me', fixture.otherTeacherToken);
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.ok(body.subscription, 'subscription payload is present');

    const [subscriptionRows] = await pool.query(
        'SELECT id FROM user_subscriptions WHERE user_id = ?',
        [fixture.otherTeacherId]
    );
    assert.equal(subscriptionRows.length, 1, 'a user_subscriptions row is auto-provisioned');
});

test('billing overview, payments and credits endpoints respond for a verified teacher', async () => {
    for (const pathname of ['/api/teacher/billing/overview', '/api/teacher/billing/payments', '/api/teacher/billing/credits']) {
        const { response, body } = await getJson(pathname, fixture.otherTeacherToken);
        assert.equal(response.status, 200, `${pathname} must return 200`);
        assert.equal(body.success, true, `${pathname} must return success:true`);
    }
});

test('admin payment summary reads the payment_transactions table', async () => {
    const { response, body } = await getJson('/api/admin/payments/summary', fixture.adminToken);
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
});

test('admin activity logs resolve the target user identity', async () => {
    const [[targetUser]] = await pool.query(
        'SELECT name, email FROM users WHERE id = ? LIMIT 1',
        [fixture.otherTeacherId]
    );
    const [insertResult] = await pool.query(
        `INSERT INTO activity_logs
            (user_id, action, target_type, target_id, details, ip_address, user_agent)
         VALUES (?, 'user_locked', 'user', ?, '{}', '127.0.0.1', 'integration-test')`,
        [fixture.adminId, fixture.otherTeacherId]
    );

    try {
        const { response, body } = await getJson(
            `/api/admin/activity-logs?action=user_locked&search=${encodeURIComponent(targetUser.email)}`,
            fixture.adminToken
        );
        assert.equal(response.status, 200);
        assert.equal(body.success, true);
        const activity = body.data.find((item) => item.id === insertResult.insertId);
        assert.ok(activity, 'inserted audit event is returned');
        assert.equal(activity.userRole, 'admin');
        assert.equal(activity.targetName, targetUser.name);
        assert.equal(activity.targetEmail, targetUser.email);
    } finally {
        await pool.query('DELETE FROM activity_logs WHERE id = ?', [insertResult.insertId]);
    }
});

test('students cannot reach billing endpoints', async () => {
    const { response } = await getJson('/api/teacher/billing/overview', fixture.token);
    assert.equal(response.status, 403);
});
