const express = require('express');
const teacherRequestController = require('../controllers/teacherRequestController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');

const router = express.Router();

// Public route to submit a request (POST /api/teacher-requests)
router.post('/', teacherRequestController.submitRequest);

// Admin routes (These will be mounted at /api/admin/teacher-requests in index.js or handled here)
// However, the service uses /admin/teacher-requests. 
// Let's create a separate router for admin if needed, or just handle it in index.js.

module.exports = router;

