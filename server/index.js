require('./src/config/env');

const {
    registerShutdownHandlers,
    startServer,
    stopServer,
} = require('./src/server');
const { validateEnv } = require('./src/config/validateEnv');
const {
    startOperationalScheduler,
} = require('./src/infrastructure/jobs/operationalScheduler');

function runServer() {
    // SEC-001: fail-fast khi thiếu cấu hình bắt buộc. Đặt trong runServer (chứ
    // không ở tầng module) để việc require entrypoint trong test không cần đủ
    // cấu hình của môi trường thật.
    validateEnv();

    // Validate/schedule jobs before binding the port so an invalid cron
    // expression fails fast without leaving a half-started HTTP listener.
    const scheduler = startOperationalScheduler({ runImmediately: false });
    let httpServer;
    try {
        httpServer = startServer();
    } catch (error) {
        void scheduler.stop();
        throw error;
    }
    void scheduler.runNow();
    registerShutdownHandlers(httpServer, {
        stop: async server => {
            await scheduler.stop();
            await stopServer(server);
        },
    });
    return httpServer;
}

if (require.main === module) {
    runServer();
}

module.exports = {
    runServer,
    startServer,
};
