const SECRET_FIELD_PATTERN = /(authorization|cookie|password|token|secret|body|headers)/i;

function sanitizeValue(value, key = '') {
    if (SECRET_FIELD_PATTERN.test(key)) return '[REDACTED]';
    if (value instanceof Error) {
        return {
            name: value.name,
            message: value.message,
            code: value.code || null,
            stack: value.stack || null,
        };
    }
    if (Array.isArray(value)) {
        return value.map(item => sanitizeValue(item));
    }
    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([childKey, childValue]) => [
                childKey,
                sanitizeValue(childValue, childKey),
            ])
        );
    }
    return value;
}

function createLogger(sink = console) {
    function write(level, message, fields = {}) {
        const record = {
            timestamp: new Date().toISOString(),
            level,
            message,
            ...sanitizeValue(fields),
        };
        const output = JSON.stringify(record);
        const method = level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log';
        sink[method]?.(output);
        return record;
    }

    return {
        debug: (message, fields) => write('debug', message, fields),
        info: (message, fields) => write('info', message, fields),
        warn: (message, fields) => write('warn', message, fields),
        error: (message, fields) => write('error', message, fields),
    };
}

const logger = createLogger();

module.exports = {
    createLogger,
    logger,
    sanitizeValue,
};
