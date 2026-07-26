require('./src/config/env');

const {
    registerShutdownHandlers,
    startServer,
} = require('./src/server');

function runServer() {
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
