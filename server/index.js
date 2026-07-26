require('./src/config/env');

const {
    registerShutdownHandlers,
    startServer,
} = require('./src/server');
const { validateEnv } = require('./src/config/validateEnv');

function runServer() {
    // SEC-001: fail-fast khi thiếu cấu hình bắt buộc. Đặt trong runServer (chứ
    // không ở tầng module) để việc require entrypoint trong test không cần đủ
    // cấu hình của môi trường thật.
    validateEnv();

    const httpServer = startServer();
    registerShutdownHandlers(httpServer);
    return httpServer;
}

if (require.main === module) {
    runServer();
}

module.exports = {
    runServer,
    startServer,
};
