require('./config/env');

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const {
    AVATAR_DIR,
    AVATAR_PUBLIC_PREFIX,
    QUESTION_IMAGE_DIR,
    QUESTION_IMAGE_PUBLIC_PREFIX,
} = require('./config/paths');
const { API_ROUTE_MOUNTS } = require('./http/api.routes');
const errorHandler = require('./http/middleware/errorHandler');
const { createRequestContext } = require('./http/middleware/requestContext');
const { globalApiLimiter } = require('./http/middleware/rateLimiters');
const { createHealthController } = require('./modules/system/health.controller');

// Số lớp proxy tin cậy. Mặc định 0 = không tin X-Forwarded-For, giữ nguyên
// hành vi req.ip hiện tại. Khi deploy sau đúng một lớp nginx/Render thì đặt
// TRUST_PROXY_HOPS=1 để rate limit khóa đúng IP client thật.
// KHÔNG BAO GIỜ đặt 'true': ai cũng giả được header để né giới hạn.
function getTrustProxyHops() {
    const hops = Number(process.env.TRUST_PROXY_HOPS);
    return Number.isInteger(hops) && hops >= 0 ? hops : 0;
}

function createApp({
    frontendOrigin = process.env.FRONTEND_URL || 'http://localhost:5173',
    checkDatabaseConnection,
    logger,
} = {}) {
    const app = express();
    const normalizedFrontendOrigin = String(frontendOrigin).replace(/\/+$/, '');

    // app.set không tạo layer nên không ảnh hưởng snapshot middleware.
    app.set('trust proxy', getTrustProxyHops());

    app.use(helmet({
        // Avatar trong /uploads được phục vụ cho frontend khác origin; mặc định
        // same-origin của helmet sẽ chặn chúng.
        crossOriginResourcePolicy: { policy: 'cross-origin' },
        // CSP để chế độ báo cáo trước: frontend dùng Google OAuth và inline
        // style của Tailwind, siết thẳng sẽ vỡ giao diện.
        contentSecurityPolicy: false,
    }));
    app.use(cors({
        origin: normalizedFrontendOrigin,
        credentials: true,
    }));
    app.use(createRequestContext({ logger }));
    app.use(express.json({ limit: '2mb' }));
    app.use(AVATAR_PUBLIC_PREFIX, express.static(AVATAR_DIR));
    app.use(QUESTION_IMAGE_PUBLIC_PREFIX, express.static(QUESTION_IMAGE_DIR));
    app.use('/api', globalApiLimiter);

    // Health check giữ inline TRƯỚC vòng lặp mount — vị trí layer 'bound dispatch'
    // nằm trong snapshot của serverBootstrap.test.js.
    app.get('/api', (req, res) => {
        res.json({ message: 'EZQuizz API is running!' });
    });
    app.get('/api/health', createHealthController({ checkDatabaseConnection }));

    for (const { prefix, router } of API_ROUTE_MOUNTS) {
        app.use(prefix, router);
    }

    app.use(errorHandler);

    return app;
}

module.exports = {
    createApp,
};
