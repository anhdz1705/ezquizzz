const express = require('express');
const adminController = require('../controllers/adminController');
const teacherRequestController = require('../controllers/teacherRequestController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(protect);
router.use(restrictTo('admin'));

// Admin Portal
router.get('/dashboard', adminController.getDashboard);
router.get('/users', adminController.getUsers);
router.patch('/users/:id/status', adminController.updateUserStatus);
router.get('/categories', adminController.getCategories);
router.post('/categories', adminController.createCategory);
router.patch('/categories/:id', adminController.updateCategory);
router.delete('/categories/:id', adminController.deleteCategory);

// Teacher Request Management
router.get('/teacher-requests', teacherRequestController.getAllRequests);
router.get('/teacher-requests/stream', teacherRequestController.streamRequests);
router.post('/teacher-requests/:id/approve', teacherRequestController.approveRequest);
router.post('/teacher-requests/:id/reject', teacherRequestController.rejectRequest);

module.exports = router;
