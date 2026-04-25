const express = require('express');
const teacherRequestController = require('../controllers/teacherRequestController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(protect);
router.use(restrictTo('admin'));

// Teacher Request Management
router.get('/teacher-requests', teacherRequestController.getAllRequests);
router.post('/teacher-requests/:id/approve', teacherRequestController.approveRequest);
router.post('/teacher-requests/:id/reject', teacherRequestController.rejectRequest);

module.exports = router;

