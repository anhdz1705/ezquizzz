require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const authRoutes = require('./routes/authRoutes');
const teacherRequestRoutes = require('./routes/teacherRequestRoutes');
const adminRoutes = require('./routes/adminRoutes');
const studentDashboardRoutes = require('./routes/studentDashboardRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Base Route
app.get('/api', (req, res) => {
    res.json({ message: 'QuizzOnline API is running!' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/teacher-requests', teacherRequestRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/student-dashboard', studentDashboardRoutes);
app.use('/api/teacher', teacherRoutes);

// Error Handler (MUST be after all routes)
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
