const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { after, before, test } = require('node:test');
const {
    cleanupQuizAttemptFixture,
    createQuizAttemptFixture,
} = require('../helpers/quizAttemptFixture');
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

async function startAttempt(fixture) {
    const response = await fetch(
        `${API_BASE_URL}/api/student-dashboard/quiz/${fixture.quizId}/start`,
        {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${fixture.token}`,
                'Content-Type': 'application/json',
            },
            body: '{}',
        }
    );
    return { response, body: await response.json() };
}

test('maintenance expires abandoned attempts and cleans bounded old data', async () => {
    const fixture = await createQuizAttemptFixture(pool);
    const suffix = crypto.randomUUID();
    try {
        const started = await startAttempt(fixture);
        assert.equal(started.response.status, 200, JSON.stringify(started.body));
        await pool.query(
            `UPDATE attempt_config_snapshots
             SET duration_minutes = 1
             WHERE attempt_id = ?`,
            [started.body.attemptId]
        );
        await pool.query(
            `UPDATE quiz_attempts
             SET started_at = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 65 SECOND)
             WHERE id = ?`,
            [started.body.attemptId]
        );

        const { closeExpiredAttempts } = require(
            '../../src/modules/attempts/attemptMaintenance.service'
        );
        const withinGrace = await closeExpiredAttempts({ batchSize: 100 });
        assert.equal(withinGrace.scanned, 0);
        const [[graceAttempt]] = await pool.query(
            'SELECT status FROM quiz_attempts WHERE id = ?',
            [started.body.attemptId]
        );
        assert.equal(graceAttempt.status, 'in_progress');

        await pool.query(
            `UPDATE quiz_attempts
             SET started_at = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 20 MINUTE)
             WHERE id = ?`,
            [started.body.attemptId]
        );

        const [sessionResult] = await pool.query(
            `INSERT INTO auth_sessions
                (id, user_id, refresh_token_hash, token_version, expires_at)
             VALUES (?, ?, ?, 0, DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 40 DAY))`,
            [
                crypto.randomUUID(),
                fixture.studentId,
                crypto.createHash('sha256').update(suffix).digest('hex'),
            ]
        );
        assert.equal(sessionResult.affectedRows, 1);
        const [activity] = await pool.query(
            `INSERT INTO activity_logs (user_id, action, created_at)
             VALUES (?, 'ops_old_activity', DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 400 DAY))`,
            [fixture.studentId]
        );
        const [notification] = await pool.query(
            `INSERT INTO notifications (user_id, title, message, is_read, created_at)
             VALUES (?, 'Old', 'Old notification', TRUE, DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 120 DAY))`,
            [fixture.studentId]
        );
        const [[plan]] = await pool.query(
            'SELECT id, price_monthly FROM subscription_plans ORDER BY id LIMIT 1'
        );
        const orderId = `ops-${suffix}`;
        await pool.query(
            `INSERT INTO payment_transactions
                (user_id, plan_id, amount, status, order_id, created_at)
             VALUES (?, ?, ?, 'pending', ?, DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 48 HOUR))`,
            [fixture.teacherId, plan.id, plan.price_monthly, orderId]
        );

        const { runOperationalMaintenance } = require(
            '../../src/modules/maintenance/maintenance.service'
        );
        const result = await runOperationalMaintenance({
            config: {
                authSessionDays: 30,
                activityLogDays: 180,
                notificationDays: 90,
                pendingPaymentHours: 24,
                batchSize: 100,
            },
        });
        assert.equal(result.attempts.submitted, 1);
        assert.ok(result.cleanup.deletedAuthSessions >= 1);
        assert.ok(result.cleanup.deletedActivityLogs >= 1);
        assert.ok(result.cleanup.deletedNotifications >= 1);
        assert.ok(result.cleanup.expiredPayments >= 1);

        const [[attempt]] = await pool.query(
            'SELECT status, submission_reason FROM quiz_attempts WHERE id = ?',
            [started.body.attemptId]
        );
        assert.equal(attempt.status, 'submitted');
        assert.equal(attempt.submission_reason, 'duration_elapsed');
        const [[payment]] = await pool.query(
            'SELECT status FROM payment_transactions WHERE order_id = ?',
            [orderId]
        );
        assert.equal(payment.status, 'expired');
        const [[oldRows]] = await pool.query(
            `SELECT
                (SELECT COUNT(*) FROM activity_logs WHERE id = ?) AS activities,
                (SELECT COUNT(*) FROM notifications WHERE id = ?) AS notifications`,
            [activity.insertId, notification.insertId]
        );
        assert.equal(Number(oldRows.activities), 0);
        assert.equal(Number(oldRows.notifications), 0);
    } finally {
        await cleanupQuizAttemptFixture(pool, fixture);
    }
});
