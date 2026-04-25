require('dotenv').config();
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const teacherRequestRoutes = require('./routes/teacherRequestRoutes');
const adminRoutes = require('./routes/adminRoutes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Base Route
app.get('/api', (req, res) => {
    res.json({ message: 'QuizzOnline API is running!' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/teacher-requests', teacherRequestRoutes);
app.use('/api/admin', adminRoutes);

// Error Handler (MUST be after all routes)
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
