require('./config/env');

const express = require('express');
const cors = require('cors');
const {
    AVATAR_DIR,
    AVATAR_PUBLIC_PREFIX,
} = require('./config/paths');
const authRoutes = require('../routes/authRoutes');
const contactRoutes = require('../routes/contactRoutes');
const notificationRoutes = require('../routes/notificationRoutes');
const adminRoutes = require('../routes/adminRoutes');
const studentDashboardRoutes = require('../routes/studentDashboardRoutes');
const teacherRoutes = require('../routes/teacherRoutes');
const paymentRoutes = require('../routes/paymentRoutes');
const joinRoutes = require('../routes/joinRoutes');
const errorHandler = require('../middlewares/errorHandler');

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

    app.get('/api', (req, res) => {
        res.json({ message: 'EZQuizz API is running!' });
    });

    app.use('/api/auth', authRoutes);
    app.use('/api/contact', contactRoutes);
    app.use('/api/notifications', notificationRoutes);
    app.use('/api/admin', adminRoutes);
    app.use('/api/join', joinRoutes);
    app.use('/api/student-dashboard', studentDashboardRoutes);
    app.use('/api/teacher', teacherRoutes);
    app.use('/api/payments', paymentRoutes);

    app.use(errorHandler);

    return app;
}

module.exports = {
    createApp,
};
