require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const authRoutes = require('./routes/authRoutes');
const teacherRequestRoutes = require('./routes/teacherRequestRoutes');
const institutionRoutes = require('./routes/institutionRoutes');
const contactRoutes = require('./routes/contactRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const studentDashboardRoutes = require('./routes/studentDashboardRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const joinRoutes = require('./routes/joinRoutes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_ORIGIN = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

// Middleware
app.use(cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
}));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Base Route
app.get('/api', (req, res) => {
    res.json({ message: 'EZQuizz API is running!' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/teacher-requests', teacherRequestRoutes);
app.use('/api/institutions', institutionRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/join', joinRoutes);
app.use('/api/student-dashboard', studentDashboardRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/payments', paymentRoutes);

// Error Handler (MUST be after all routes)
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
