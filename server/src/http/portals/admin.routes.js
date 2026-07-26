const express = require('express');
const dashboardsAdminController = require('../../modules/dashboards/admin.controller');
const categoriesAdminController = require('../../modules/categories/admin.controller');
const usersAdminController = require('../../modules/users/admin.controller');
const paymentsAdminController = require('../../modules/payments/admin.controller');
const communityAdminController = require('../../modules/community/admin.controller');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.use(restrictTo('admin'));

// Admin Portal
router.get('/dashboard', dashboardsAdminController.getDashboard);
router.get('/users', usersAdminController.getUsers);
router.patch('/users/:id/status', usersAdminController.updateUserStatus);
router.get('/categories', categoriesAdminController.getCategories);
router.post('/categories', categoriesAdminController.createCategory);
router.patch('/categories/:id', categoriesAdminController.updateCategory);
router.delete('/categories/:id', categoriesAdminController.deleteCategory);
router.get('/community-contributions', communityAdminController.getAdminContributions);
router.get('/community-contributions/:quizId', communityAdminController.getAdminContributionDetail);
router.put('/community-contributions/:quizId/approve', communityAdminController.approveContribution);
router.put('/community-contributions/:quizId/reject', communityAdminController.rejectContribution);

// Payment Management
router.get('/payments/summary', paymentsAdminController.getPaymentSummary);
router.get('/payments', paymentsAdminController.getPayments);
router.get('/payments/:id', paymentsAdminController.getPaymentDetail);

module.exports = router;
