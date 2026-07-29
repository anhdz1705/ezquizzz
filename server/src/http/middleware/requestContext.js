const crypto = require('node:crypto');
const { logger: defaultLogger } = require('../../shared/logger');

function createRequestContext({ logger = defaultLogger } = {}) {
    return function requestContext(req, res, next) {
        const startedAt = process.hrtime.bigint();
        req.requestId = crypto.randomUUID();
        res.setHeader('X-Request-Id', req.requestId);

        res.once('finish', () => {
            const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
            logger.info('http_request', {
                requestId: req.requestId,
                userId: req.user?.id || null,
                method: req.method,
                route: req.originalUrl,
                statusCode: res.statusCode,
                durationMs: Number(durationMs.toFixed(2)),
            });
        });

        next();
    };
}

module.exports = {
    createRequestContext,
};
