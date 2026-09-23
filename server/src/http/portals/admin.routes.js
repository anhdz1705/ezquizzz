const express = require('express');
const dashboardsAdminController = require('../../modules/dashboards/admin.controller');
const categoriesAdminController = require('../../modules/categories/admin.controller');
const usersAdminController = require('../../modules/users/admin.controller');
const paymentsAdminController = require('../../modules/payments/admin.controller');
const communityAdminController = require('../../modules/community/admin.controller');
const activityController = require('../../modules/activity/activity.controller');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');

const router = express.Router();

router.use(protect);
router.use(restrictTo('admin'));

// Admin Portal
router.get('/dashboard', dashboardsAdminController.getDashboard);
router.get('/users', usersAdminController.getUsers);
router.get('/activity-logs', activityController.getActivityLogs);
router.patch('/users/:id/status', validate(schemas.adminUserStatus), usersAdminController.updateUserStatus);
router.get('/categories', categoriesAdminController.getCategories);
router.post('/categories', validate(schemas.createCategory), categoriesAdminController.createCategory);
router.patch('/categories/:id', validate(schemas.updateCategory), categoriesAdminController.updateCategory);
router.delete('/categories/:id', validate(schemas.empty), categoriesAdminController.deleteCategory);
router.get('/community-contributions', communityAdminController.getAdminContributions);
router.get('/community-contributions/:quizId', communityAdminController.getAdminContributionDetail);
router.put('/community-contributions/:quizId/approve', validate(schemas.approveContribution), communityAdminController.approveContribution);
router.put('/community-contributions/:quizId/reject', validate(schemas.rejectContribution), communityAdminController.rejectContribution);

// Payment Management
router.get('/payments/summary', paymentsAdminController.getPaymentSummary);
router.get('/payments', paymentsAdminController.getPayments);
router.get('/payments/:id', paymentsAdminController.getPaymentDetail);

module.exports = router;
