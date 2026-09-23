const db = require('../../infrastructure/database/pool');

function createHealthController({
    checkDatabaseConnection = db.checkDatabaseConnection,
    now = () => new Date(),
} = {}) {
    return async function getHealth(req, res) {
        const startedAt = process.hrtime.bigint();
        try {
            await checkDatabaseConnection();
            const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
            res.json({
                status: 'ok',
                database: 'up',
                timestamp: now().toISOString(),
                durationMs: Number(durationMs.toFixed(2)),
                requestId: req.requestId,
            });
        } catch {
            const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
            res.status(503).json({
                status: 'degraded',
                database: 'down',
                timestamp: now().toISOString(),
                durationMs: Number(durationMs.toFixed(2)),
                requestId: req.requestId,
            });
        }
    };
}

module.exports = {
    createHealthController,
};
