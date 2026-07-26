const express = require('express');
const adminController = require('../../../controllers/adminController');
const categoriesAdminController = require('../../modules/categories/admin.controller');
const paymentsAdminController = require('../../modules/payments/admin.controller');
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
router.get('/payments/summary', paymentsAdminController.getPaymentSummary);
router.get('/payments', paymentsAdminController.getPayments);
router.get('/payments/:id', paymentsAdminController.getPaymentDetail);

module.exports = router;
