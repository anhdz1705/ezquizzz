const assert = require('node:assert/strict');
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
    return {
        response,
        body: text ? JSON.parse(text) : null,
    };
}

test('health checks the database and propagates a request id', async () => {
    const { response, body } = await api('/api/health');
    assert.equal(response.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'up');
    assert.equal(body.requestId, response.headers.get('x-request-id'));
    assert.ok(Number.isFinite(body.durationMs));

    const [[clock]] = await applicationPool.query(
        'SELECT @@session.time_zone AS timeZone, UTC_TIMESTAMP(3) AS utcNow'
    );
    assert.equal(clock.timeZone, '+00:00');
    assert.ok(clock.utcNow instanceof Date);
});

test('health returns 503 when the database probe fails', async () => {
    const { createHealthController } = require('../../src/modules/system/health.controller');
    let statusCode = 200;
    let payload;
    const handler = createHealthController({
        checkDatabaseConnection: async () => {
            throw new Error('offline');
        },
        now: () => new Date('2026-07-29T00:00:00.000Z'),
    });
    await handler(
        { requestId: 'health-request' },
        {
            status(code) {
                statusCode = code;
                return this;
            },
            json(value) {
                payload = value;
            },
        }
    );
    assert.equal(statusCode, 503);
    assert.equal(payload.database, 'down');
    assert.equal(payload.requestId, 'health-request');
});

test('structured logger redacts request secrets and writes one JSON line', () => {
    const lines = [];
    const { createLogger } = require('../../src/shared/logger');
    const logger = createLogger({
        log: line => lines.push(line),
        warn: line => lines.push(line),
        error: line => lines.push(line),
    });

    logger.info('request_test', {
        requestId: 'req-1',
        userId: 7,
        route: '/api/auth/login',
        durationMs: 12.5,
        body: { password: 'not-for-logs' },
        accessToken: 'also-secret',
    });

    assert.equal(lines.length, 1);
    const record = JSON.parse(lines[0]);
    assert.equal(record.level, 'info');
    assert.equal(record.requestId, 'req-1');
    assert.equal(record.body, '[REDACTED]');
    assert.equal(record.accessToken, '[REDACTED]');
});

test('every write route has the centralized validation middleware', () => {
    const { API_ROUTE_MOUNTS } = require('../../src/http/api.routes');
    const writeMethods = new Set(['post', 'put', 'patch', 'delete']);
    const missing = [];
    let writeRouteCount = 0;

    for (const { prefix, router } of API_ROUTE_MOUNTS) {
        for (const layer of router.stack) {
            if (!layer.route) continue;
            const methods = Object.keys(layer.route.methods).filter(method => writeMethods.has(method));
            for (const method of methods) {
                writeRouteCount += 1;
                if (!layer.route.stack.some(handler => handler.handle.name === 'validateRequest')) {
                    missing.push(`${method.toUpperCase()} ${prefix}${layer.route.path}`);
                }
            }
        }
    }

    assert.ok(writeRouteCount > 40);
    assert.deepEqual(missing, []);
});

test('AI question limit honors a smaller config and never exceeds the hard cap', () => {
    const service = require('../../src/infrastructure/ai/aiQuestionService');
    const { schemas } = require('../../src/http/validation/writeSchemas');
    const original = process.env.AI_QUESTION_MAX_COUNT;
    try {
        process.env.AI_QUESTION_MAX_COUNT = '7';
        assert.equal(service.getMaxQuestionCount(), 7);
        process.env.AI_QUESTION_MAX_COUNT = '999';
        assert.equal(service.getMaxQuestionCount(), service.HARD_MAX_COUNT);
        process.env.AI_QUESTION_MAX_COUNT = 'invalid';
        assert.equal(service.getMaxQuestionCount(), service.DEFAULT_MAX_COUNT);

        const legacyPayload = schemas.aiGenerate.validate({
            category_id: 1,
            count: 2,
            sourceText: 'x'.repeat(80),
        });
        assert.equal(legacyPayload.error, undefined);
    } finally {
        if (original === undefined) delete process.env.AI_QUESTION_MAX_COUNT;
        else process.env.AI_QUESTION_MAX_COUNT = original;
    }
});

test('scheduler skips overlapping runs and stops cleanly', async () => {
    const { startOperationalScheduler } = require('../../src/infrastructure/jobs/operationalScheduler');
    let scheduledCallback;
    let stopCalls = 0;
    let maintenanceCalls = 0;
    let releaseMaintenance;
    const maintenanceGate = new Promise(resolve => {
        releaseMaintenance = resolve;
    });
    const scheduler = startOperationalScheduler({
        enabled: true,
        schedule: '* * * * *',
        runImmediately: false,
        maintenance: async () => {
            maintenanceCalls += 1;
            await maintenanceGate;
            return { attempts: {}, cleanup: {} };
        },
        logger: { info() {}, error() {} },
        cronLibrary: {
            validate: () => true,
            schedule: (schedule, callback, options) => {
                assert.equal(options.timezone, 'UTC');
                scheduledCallback = callback;
                return { stop: () => { stopCalls += 1; } };
            },
        },
    });

    const firstRun = scheduler.runNow();
    assert.equal(await scheduledCallback(), null);
    assert.equal(maintenanceCalls, 1);
    releaseMaintenance();
    await firstRun;
    await scheduler.stop();
    assert.equal(stopCalls, 1);
    assert.equal(await scheduler.runNow(), null);
});

test('inactive status revokes sessions and increments token version atomically', async () => {
    const fixture = await createAuthorizationFixture(pool);
    try {
        const { response } = await api(
            `/api/admin/users/${fixture.otherTeacherId}/status`,
            fixture.adminToken,
            { method: 'PATCH', body: { status: 'inactive' } }
        );
        assert.equal(response.status, 200);

        const [[user]] = await pool.query(
            'SELECT status, token_version FROM users WHERE id = ?',
            [fixture.otherTeacherId]
        );
        const [[session]] = await pool.query(
            'SELECT revoked_at FROM auth_sessions WHERE user_id = ?',
            [fixture.otherTeacherId]
        );
        assert.equal(user.status, 'inactive');
        assert.equal(Number(user.token_version), 1);
        assert.ok(session.revoked_at);

        const oldSession = await api('/api/teacher/dashboard', fixture.otherTeacherToken);
        assert.equal(oldSession.response.status, 401);
    } finally {
        await cleanupAuthorizationFixture(pool, fixture);
    }
});
