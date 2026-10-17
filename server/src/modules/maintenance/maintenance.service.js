const db = require('../../infrastructure/database/pool');
const { withTransaction } = require('../../infrastructure/database/withTransaction');
const { closeExpiredAttempts } = require('../attempts/attemptMaintenance.service');
const { syncExpiredQuizzes } = require('../quizzes/quizzes.service');

const DEFAULT_RETENTION = Object.freeze({
    authSessionDays: 30,
    activityLogDays: 180,
    notificationDays: 90,
    pendingPaymentHours: 24,
    batchSize: 500,
});

function readBoundedInteger(value, fallback, min, max) {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= min && parsed <= max
        ? parsed
        : fallback;
}

function getMaintenanceConfig(env = process.env) {
    return {
        authSessionDays: readBoundedInteger(
            env.OPS_AUTH_SESSION_RETENTION_DAYS,
            DEFAULT_RETENTION.authSessionDays,
            1,
            365
        ),
        activityLogDays: readBoundedInteger(
            env.OPS_ACTIVITY_LOG_RETENTION_DAYS,
            DEFAULT_RETENTION.activityLogDays,
            30,
            3650
        ),
        notificationDays: readBoundedInteger(
            env.OPS_NOTIFICATION_RETENTION_DAYS,
            DEFAULT_RETENTION.notificationDays,
            7,
            3650
        ),
        pendingPaymentHours: readBoundedInteger(
            env.OPS_PENDING_PAYMENT_EXPIRY_HOURS,
            DEFAULT_RETENTION.pendingPaymentHours,
            1,
            168
        ),
        batchSize: readBoundedInteger(
            env.OPS_MAINTENANCE_BATCH_SIZE,
            DEFAULT_RETENTION.batchSize,
            10,
            5000
        ),
    };
}

async function cleanupOperationalData(config = getMaintenanceConfig(), connection = db) {
    return withTransaction(async transaction => {
        const [sessions, activityLogs, notifications, payments] = await Promise.all([
            transaction.query(
                `DELETE FROM auth_sessions
                 WHERE id IN (
                     SELECT id FROM auth_sessions
                     WHERE expires_at < UTC_TIMESTAMP(3) - (? * INTERVAL '1 day')
                        OR revoked_at < UTC_TIMESTAMP(3) - (? * INTERVAL '1 day')
                     LIMIT ?
                 )`,
                [config.authSessionDays, config.authSessionDays, config.batchSize]
            ),
            transaction.query(
                `DELETE FROM activity_logs
                 WHERE id IN (
                     SELECT id FROM activity_logs
                     WHERE created_at < UTC_TIMESTAMP(3) - (? * INTERVAL '1 day')
                     LIMIT ?
                 )`,
                [config.activityLogDays, config.batchSize]
            ),
            transaction.query(
                `DELETE FROM notifications
                 WHERE id IN (
                     SELECT id FROM notifications
                     WHERE is_read = TRUE
                       AND created_at < UTC_TIMESTAMP(3) - (? * INTERVAL '1 day')
                     LIMIT ?
                 )`,
                [config.notificationDays, config.batchSize]
            ),
            transaction.query(
                `UPDATE payment_transactions
                 SET status = 'expired',
                     updated_at = UTC_TIMESTAMP(3)
                 WHERE id IN (
                     SELECT id FROM payment_transactions
                     WHERE status = 'pending'
                       AND created_at < UTC_TIMESTAMP(3) - (? * INTERVAL '1 hour')
                     LIMIT ?
                 )`,
                [config.pendingPaymentHours, config.batchSize]
            ),
        ]);

        return {
            deletedAuthSessions: sessions[0].affectedRows,
            deletedActivityLogs: activityLogs[0].affectedRows,
            deletedNotifications: notifications[0].affectedRows,
            expiredPayments: payments[0].affectedRows,
        };
    }, connection);
}

async function runOperationalMaintenance(options = {}) {
    const config = options.config || getMaintenanceConfig(options.env);
    const attempts = await closeExpiredAttempts({
        batchSize: config.batchSize,
        connection: options.connection || db,
    });
    await syncExpiredQuizzes(options.connection || db);
    const cleanup = await cleanupOperationalData(config, options.connection || db);
    return { attempts, cleanup };
}

module.exports = {
    DEFAULT_RETENTION,
    cleanupOperationalData,
    getMaintenanceConfig,
    readBoundedInteger,
    runOperationalMaintenance,
};
