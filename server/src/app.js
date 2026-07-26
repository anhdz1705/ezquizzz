require('./config/env');

const express = require('express');
const cors = require('cors');
const {
    AVATAR_DIR,
    AVATAR_PUBLIC_PREFIX,
} = require('./config/paths');
const { API_ROUTE_MOUNTS } = require('./http/api.routes');
const errorHandler = require('./http/middleware/errorHandler');

function createApp({
    frontendOrigin = process.env.FRONTEND_URL || 'http://localhost:5173',
} = {}) {
    const app = express();
    const normalizedFrontendOrigin = String(frontendOrigin).replace(/\/+$/, '');

    app.use(cors({
        origin: normalizedFrontendOrigin,
        credentials: true,
    }));
    app.use(express.json());
    app.use(AVATAR_PUBLIC_PREFIX, express.static(AVATAR_DIR));

    // Health check giữ inline TRƯỚC vòng lặp mount — vị trí layer 'bound dispatch'
    // nằm trong snapshot của serverBootstrap.test.js.
    app.get('/api', (req, res) => {
        res.json({ message: 'EZQuizz API is running!' });
    });

    for (const { prefix, router } of API_ROUTE_MOUNTS) {
        app.use(prefix, router);
    }

    app.use(errorHandler);

    return app;
}

module.exports = {
    createApp,
};
