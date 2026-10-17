const assert = require('node:assert/strict');
const { EventEmitter, once } = require('node:events');
const net = require('node:net');
const path = require('node:path');
const {
    after,
    test,
} = require('node:test');
const EXPECTED_API_ROUTES = require('../contracts/apiRouteManifest');

const ROUTE_MOUNTS = [
    '/api/auth',
    '/api/contact',
    '/api/notifications',
    '/api/admin',
    '/api/join',
    '/api/student-dashboard',
    '/api/teacher',
    '/api/payments',
];

let databasePool;

after(async () => {
    if (databasePool) {
        await databasePool.closeDatabasePool();
    }
});

function getAppLayerManifest(app) {
    return app._router.stack.map(layer => [
        layer.name,
        layer.route?.path || null,
        layer.route
            ? Object.keys(layer.route.methods)
                .filter(method => layer.route.methods[method])
                .sort()
            : [],
        layer.regexp?.source || null,
        layer.handle.length === 4,
        layer.handle?.stack?.filter(nestedLayer => !nestedLayer.route).length || 0,
        layer.handle?.stack
            ?.filter(nestedLayer => nestedLayer.route)
            .reduce(
                (count, nestedLayer) => count
                    + Object.values(nestedLayer.route.methods).filter(Boolean).length,
                0
            ) || 0,
    ]);
}

function getApiRouteManifest(app) {
    const routerLayers = app._router.stack.filter(layer => layer.name === 'router');
    assert.equal(routerLayers.length, ROUTE_MOUNTS.length);

    return routerLayers.flatMap((layer, index) => {
        const prefix = ROUTE_MOUNTS[index];
        return layer.handle.stack.flatMap(nestedLayer => {
            if (!nestedLayer.route) return [];

            const paths = Array.isArray(nestedLayer.route.path)
                ? nestedLayer.route.path
                : [nestedLayer.route.path];
            const methods = Object.keys(nestedLayer.route.methods)
                .filter(method => nestedLayer.route.methods[method]);

            return paths.flatMap(routePath => methods.map(
                method => `${method.toUpperCase()} ${prefix}${routePath}`
            ));
        });
    }).sort();
}

test('importing the compatibility entrypoint does not bind a network port', async () => {
    const originalListen = net.Server.prototype.listen;
    let listenCalls = 0;

    net.Server.prototype.listen = function listenSpy() {
        listenCalls += 1;
        return this;
    };

    let entrypoint;
    try {
        entrypoint = require('../../index');
        await new Promise(resolve => setImmediate(resolve));
    } finally {
        net.Server.prototype.listen = originalListen;
    }

    databasePool = require('../../src/infrastructure/database/pool');
    assert.equal(listenCalls, 0);
    assert.equal(typeof entrypoint.runServer, 'function');
    assert.equal(typeof entrypoint.startServer, 'function');
});

test('createApp preserves environment anchoring, middleware order, and all 116 API routes', () => {
    const {
        ENV_FILE,
        SERVER_ROOT,
    } = require('../../src/config/env');
    const { createApp } = require('../../src/app');
    const app = createApp();
    const expectedServerRoot = path.resolve(__dirname, '..', '..');

    assert.equal(SERVER_ROOT, expectedServerRoot);
    assert.equal(ENV_FILE, path.join(expectedServerRoot, '.env'));
    // SEC-001: helmet chạy trước cors để mọi phản hồi (kể cả preflight bị từ
    // chối) đều mang security header; globalApiLimiter đặt sau serveStatic để
    // không tính avatar tĩnh vào hạn mức API. Các limiter còn lại gắn trực tiếp
    // vào từng route nên KHÔNG làm đổi số nested layer của router bên dưới.
    assert.deepEqual(getAppLayerManifest(app), [
        ['query', null, [], '^\\/?(?=\\/|$)', false, 0, 0],
        ['expressInit', null, [], '^\\/?(?=\\/|$)', false, 0, 0],
        ['helmetMiddleware', null, [], '^\\/?(?=\\/|$)', false, 0, 0],
        ['corsMiddleware', null, [], '^\\/?(?=\\/|$)', false, 0, 0],
        ['requestContext', null, [], '^\\/?(?=\\/|$)', false, 0, 0],
        ['jsonParser', null, [], '^\\/?(?=\\/|$)', false, 0, 0],
        ['serveStatic', null, [], '^\\/uploads\\/avatars\\/?(?=\\/|$)', false, 0, 0],
        ['globalApiLimiter', null, [], '^\\/api\\/?(?=\\/|$)', false, 0, 0],
        ['bound dispatch', '/api', ['get'], '^\\/api\\/?$', false, 0, 0],
        ['bound dispatch', '/api/health', ['get'], '^\\/api\\/health\\/?$', false, 0, 0],
        ['router', null, [], '^\\/api\\/auth\\/?(?=\\/|$)', false, 0, 18],
        ['router', null, [], '^\\/api\\/contact\\/?(?=\\/|$)', false, 0, 1],
        ['router', null, [], '^\\/api\\/notifications\\/?(?=\\/|$)', false, 1, 5],
        ['router', null, [], '^\\/api\\/admin\\/?(?=\\/|$)', false, 2, 15],
        ['router', null, [], '^\\/api\\/join\\/?(?=\\/|$)', false, 0, 1],
        ['router', null, [], '^\\/api\\/student-dashboard\\/?(?=\\/|$)', false, 2, 23],
        ['router', null, [], '^\\/api\\/teacher\\/?(?=\\/|$)', false, 2, 67],
        ['router', null, [], '^\\/api\\/payments\\/?(?=\\/|$)', false, 0, 1],
        ['errorHandler', null, [], '^\\/?(?=\\/|$)', true, 0, 0],
    ]);
    assert.deepEqual(getApiRouteManifest(app), EXPECTED_API_ROUTES);
});

test('server startup stays available when the database check fails and stop is idempotent', async t => {
    const { createApp } = require('../../src/app');
    const {
        startServer,
        stopServer,
    } = require('../../src/server');
    const logMessages = [];
    const errorMessages = [];
    let databaseChecks = 0;
    let databaseCloses = 0;
    const logger = {
        log: (...args) => logMessages.push(args),
        error: (...args) => errorMessages.push(args),
    };
    const closeDatabasePool = async () => {
        databaseCloses += 1;
    };
    const httpServer = startServer({
        app: createApp({ frontendOrigin: 'http://localhost:5173/' }),
        port: 0,
        logger,
        checkDatabaseConnection: async () => {
            databaseChecks += 1;
            throw new Error('database unavailable for bootstrap test');
        },
    });

    t.after(async () => {
        if (httpServer.listening) {
            await stopServer(httpServer, { closeDatabasePool });
        }
    });

    await once(httpServer, 'listening');
    const address = httpServer.address();
    assert.ok(address && typeof address === 'object');

    const response = await fetch(`http://127.0.0.1:${address.port}/api`, {
        headers: {
            Origin: 'http://localhost:5173',
        },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
        message: 'EZQuizz API is running!',
    });
    assert.equal(
        response.headers.get('access-control-allow-origin'),
        'http://localhost:5173'
    );
    assert.equal(
        response.headers.get('access-control-allow-credentials'),
        'true'
    );

    await new Promise(resolve => setImmediate(resolve));
    assert.equal(databaseChecks, 1);
    assert.equal(logMessages.length, 1);
    assert.deepEqual(errorMessages, [[
        'Error connecting to MySQL:',
        'database unavailable for bootstrap test',
    ]]);

    const firstStop = stopServer(httpServer, { closeDatabasePool });
    const secondStop = stopServer(httpServer, { closeDatabasePool });
    assert.equal(firstStop, secondStop);
    await firstStop;

    assert.equal(httpServer.listening, false);
    assert.equal(databaseCloses, 1);
});

test('shutdown signal handling triggers one graceful stop', async () => {
    const { registerShutdownHandlers } = require('../../src/server');
    const processObject = new EventEmitter();
    const logMessages = [];
    let stopCalls = 0;
    processObject.exitCode = 0;

    const registration = registerShutdownHandlers({}, {
        logger: {
            log: message => logMessages.push(message),
            error: (...args) => assert.fail(`Unexpected shutdown error: ${args.join(' ')}`),
        },
        processObject,
        stop: async () => {
            stopCalls += 1;
        },
    });

    processObject.emit('SIGTERM');
    processObject.emit('SIGINT');
    await registration.shutdown('SIGTERM');
    registration.dispose();

    assert.equal(stopCalls, 1);
    assert.deepEqual(logMessages, [
        'Received SIGTERM. Shutting down gracefully...',
    ]);
    assert.equal(processObject.listenerCount('SIGINT'), 0);
    assert.equal(processObject.listenerCount('SIGTERM'), 0);
    assert.equal(processObject.exitCode, 0);
});

test('shutdown applies a total database deadline and a hard process fallback', async () => {
    const {
        DEFAULT_SHUTDOWN_TIMEOUT_MS,
        getShutdownTimeoutMs,
        registerShutdownHandlers,
        stopServer,
    } = require('../../src/server');

    assert.equal(getShutdownTimeoutMs('2500'), 2500);
    assert.equal(getShutdownTimeoutMs('invalid'), DEFAULT_SHUTDOWN_TIMEOUT_MS);

    await assert.rejects(
        stopServer({ listening: false }, {
            closeDatabasePool: () => new Promise(() => {}),
            timeoutMs: 15,
        }),
        /Database pool did not close/
    );

    const processObject = new EventEmitter();
    const errorMessages = [];
    const exitCodes = [];
    processObject.exitCode = 0;
    const registration = registerShutdownHandlers({}, {
        logger: {
            log: () => {},
            error: message => errorMessages.push(message),
        },
        processObject,
        stop: () => new Promise(() => {}),
        forceExit: code => {
            processObject.exitCode = code;
            exitCodes.push(code);
        },
        forceExitTimeoutMs: 15,
    });

    processObject.emit('SIGTERM');
    await new Promise(resolve => setTimeout(resolve, 30));
    registration.dispose();

    assert.deepEqual(exitCodes, [1]);
    assert.equal(processObject.exitCode, 1);
    assert.deepEqual(errorMessages, [
        'Graceful shutdown exceeded 15ms. Forcing process exit.',
    ]);
});
