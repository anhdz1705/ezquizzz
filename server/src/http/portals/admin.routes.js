const express = require('express');
const adminController = require('../../../controllers/adminController');
const categoriesAdminController = require('../../modules/categories/admin.controller');
const adminPaymentController = require('../../../controllers/adminPaymentController');
const communityContributionController = require('../../../controllers/communityContributionController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.use(restrictTo('admin'));

// Admin Portal
router.get('/dashboard', adminController.getDashboard);
router.get('/users', adminController.getUsers);
router.patch('/users/:id/status', adminController.updateUserStatus);
router.get('/categories', categoriesAdminController.getCategories);
router.post('/categories', categoriesAdminController.createCategory);
router.patch('/categories/:id', categoriesAdminController.updateCategory);
router.delete('/categories/:id', categoriesAdminController.deleteCategory);
router.get('/community-contributions', communityContributionController.getAdminContributions);
router.get('/community-contributions/:quizId', communityContributionController.getAdminContributionDetail);
router.put('/community-contributions/:quizId/approve', communityContributionController.approveContribution);
router.put('/community-contributions/:quizId/reject', communityContributionController.rejectContribution);

// Payment Management
router.get('/payments/summary', adminPaymentController.getPaymentSummary);
router.get('/payments', adminPaymentController.getPayments);
router.get('/payments/:id', adminPaymentController.getPaymentDetail);

module.exports = router;
