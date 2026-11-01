require('./config/env');

const { createApp } = require('./app');
const db = require('./infrastructure/database/pool');

const DEFAULT_PORT = 5000;
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 15000;
const shutdownPromises = new WeakMap();

async function autoMigrate(logger = console) {
    if (process.env.NODE_ENV === 'test') return;
    try {
        const { up } = require('./infrastructure/database/migrator');
        const database = String(process.env.DB_NAME || '').trim();
        if (!database) return;
        const config = {
            host: process.env.DB_HOST || '127.0.0.1',
            port: Number(process.env.DB_PORT || 5432),
            user: process.env.DB_USER || 'postgres',
            password: process.env.DB_PASSWORD ?? '',
            database,
        };
        const result = await up(config, { logger: null });
        if (result.applied.length > 0) {
            logger.log(`[Database] Đã tự động áp dụng ${result.applied.length} migration: ${result.applied.join(', ')}`);
        }
    } catch (err) {
        logger.error('[Database] Cảnh báo kiểm tra migration:', err.message);
    }
}

function getShutdownTimeoutMs(value = process.env.SHUTDOWN_TIMEOUT_MS) {
    const timeoutMs = Number(value);
    return Number.isFinite(timeoutMs) && timeoutMs >= 1000
        ? Math.floor(timeoutMs)
        : DEFAULT_SHUTDOWN_TIMEOUT_MS;
}

function startServer({
    app = createApp(),
    port = process.env.PORT || DEFAULT_PORT,
    logger = console,
    checkDatabaseConnection = db.checkDatabaseConnection,
} = {}) {
    const httpServer = app.listen(port, () => {
        logger.log(`🚀 Server is running on http://localhost:${port}`);

        Promise.resolve()
            .then(() => checkDatabaseConnection())
            .then(() => logger.log('Connected to MySQL database'))
            .then(() => autoMigrate(logger))
            .catch(error => {
                logger.error('Error connecting to MySQL:', error.message);
            });
    });

    return httpServer;
}

function closeHttpServer(httpServer, timeoutMs) {
    if (!httpServer?.listening) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        let settled = false;
        const finish = error => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            if (error) {
                reject(error);
                return;
            }
            resolve();
        };
        const timeout = setTimeout(() => {
            if (typeof httpServer.closeAllConnections === 'function') {
                httpServer.closeAllConnections();
            }
            finish(new Error(`HTTP server did not close within ${timeoutMs}ms.`));
        }, timeoutMs);

        httpServer.close(finish);
    });
}

function waitWithTimeout(promise, timeoutMs, timeoutMessage) {
    let timeout;
    const timeoutPromise = new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
    });

    return Promise.race([promise, timeoutPromise])
        .finally(() => clearTimeout(timeout));
}

function stopServer(httpServer, {
    closeDatabasePool = db.closeDatabasePool,
    timeoutMs = getShutdownTimeoutMs(),
} = {}) {
    if (!httpServer) {
        return Promise.resolve();
    }

    const existingShutdown = shutdownPromises.get(httpServer);
    if (existingShutdown) {
        return existingShutdown;
    }

    const shutdown = (async () => {
        const deadline = Date.now() + timeoutMs;
        let httpError;
        let databaseError;

        try {
            await closeHttpServer(httpServer, timeoutMs);
        } catch (error) {
            httpError = error;
        }

        try {
            const remainingTime = Math.max(deadline - Date.now(), 1);
            await waitWithTimeout(
                Promise.resolve().then(() => closeDatabasePool()),
                remainingTime,
                `Database pool did not close within the ${timeoutMs}ms shutdown budget.`
            );
        } catch (error) {
            databaseError = error;
        }

        if (httpError && databaseError) {
            throw new AggregateError(
                [httpError, databaseError],
                'Failed to close the HTTP server and database pool.'
            );
        }
        if (httpError) throw httpError;
        if (databaseError) throw databaseError;
    })();

    shutdownPromises.set(httpServer, shutdown);
    return shutdown;
}

function registerShutdownHandlers(httpServer, {
    logger = console,
    processObject = process,
    stop = stopServer,
    forceExit = code => {
        processObject.exitCode = code;
        if (typeof processObject.exit === 'function') {
            processObject.exit(code);
        }
    },
    forceExitTimeoutMs = getShutdownTimeoutMs() + 1000,
} = {}) {
    let shutdownPromise;
    let forceExitTimer;

    const shutdown = signal => {
        if (!shutdownPromise) {
            logger.log(`Received ${signal}. Shutting down gracefully...`);
            forceExitTimer = setTimeout(() => {
                logger.error(
                    `Graceful shutdown exceeded ${forceExitTimeoutMs}ms. Forcing process exit.`
                );
                forceExit(1);
            }, forceExitTimeoutMs);
            forceExitTimer.unref?.();

            shutdownPromise = Promise.resolve(stop(httpServer))
                .then(() => clearTimeout(forceExitTimer))
                .catch(error => {
                    processObject.exitCode = 1;
                    logger.error('Failed to shut down server:', error);
                });
        }
        return shutdownPromise;
    };

    const handlers = {
        SIGINT: () => shutdown('SIGINT'),
        SIGTERM: () => shutdown('SIGTERM'),
    };

    processObject.once('SIGINT', handlers.SIGINT);
    processObject.once('SIGTERM', handlers.SIGTERM);

    return {
        shutdown,
        dispose() {
            clearTimeout(forceExitTimer);
            processObject.removeListener('SIGINT', handlers.SIGINT);
            processObject.removeListener('SIGTERM', handlers.SIGTERM);
        },
    };
}

module.exports = {
    DEFAULT_SHUTDOWN_TIMEOUT_MS,
    getShutdownTimeoutMs,
    registerShutdownHandlers,
    startServer,
    stopServer,
};
