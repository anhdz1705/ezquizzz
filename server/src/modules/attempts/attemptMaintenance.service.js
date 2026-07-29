const db = require('../../infrastructure/database/pool');
const { withTransaction } = require('../../infrastructure/database/withTransaction');
const {
    findExpiredAttemptIds,
    loadExpiredAttemptForUpdate,
} = require('./attemptSnapshots.repository');
const { finalizeDeadlineAttempt } = require('./attempts.service');

async function closeExpiredAttempts({ batchSize = 100, connection = db } = {}) {
    const attemptIds = await findExpiredAttemptIds(connection, batchSize);
    const summary = {
        scanned: attemptIds.length,
        submitted: 0,
        expired: 0,
        skipped: 0,
    };

    for (const attemptId of attemptIds) {
        const outcome = await withTransaction(async transaction => {
            const attempt = await loadExpiredAttemptForUpdate(transaction, attemptId);
            if (!attempt) return null;
            return finalizeDeadlineAttempt(transaction, attempt);
        }, connection);

        if (!outcome) {
            summary.skipped += 1;
        } else if (outcome.autoSubmitted) {
            summary.submitted += 1;
        } else {
            summary.expired += 1;
        }
    }

    return summary;
}

module.exports = {
    closeExpiredAttempts,
};
