const express = require('express');
const adminController = require('../controllers/adminController');
const adminPaymentController = require('../controllers/adminPaymentController');
const teacherRequestController = require('../controllers/teacherRequestController');
const institutionController = require('../controllers/institutionController');
const communityContributionController = require('../controllers/communityContributionController');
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
router.get('/community-contributions', communityContributionController.getAdminContributions);
router.get('/community-contributions/:quizId', communityContributionController.getAdminContributionDetail);
router.put('/community-contributions/:quizId/approve', communityContributionController.approveContribution);
router.put('/community-contributions/:quizId/reject', communityContributionController.rejectContribution);

// Payment Management
router.get('/payments/summary', adminPaymentController.getPaymentSummary);
router.get('/payments', adminPaymentController.getPayments);
router.get('/payments/:id', adminPaymentController.getPaymentDetail);

// Education Institution Management
router.get('/institutions', institutionController.getAdminInstitutions);
router.post('/institutions', institutionController.createAdminInstitution);
router.put('/institutions/:id', institutionController.updateAdminInstitution);
router.put('/institutions/:id/approve', institutionController.approveInstitution);
router.put('/institutions/:id/reject', institutionController.rejectInstitution);
router.put('/institutions/:id/deactivate', institutionController.deactivateInstitution);

// Teacher Request Management
router.get('/teacher-requests', teacherRequestController.getAllRequests);
router.get('/teacher-requests/stream', teacherRequestController.streamRequests);
router.get('/teacher-requests/:id', teacherRequestController.getRequestById);
router.put('/teacher-requests/:id/approve', teacherRequestController.approveRequest);
router.put('/teacher-requests/:id/reject', teacherRequestController.rejectRequest);
router.put('/teacher-requests/:id/request-more-info', teacherRequestController.requestMoreInfo);
router.post('/teacher-requests/:id/approve', teacherRequestController.approveRequest);
router.post('/teacher-requests/:id/reject', teacherRequestController.rejectRequest);

module.exports = router;
