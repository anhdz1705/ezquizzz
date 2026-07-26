const express = require('express');
const categoriesTeacherController = require('../../modules/categories/teacher.controller');
const questionsController = require('../../modules/questions/questions.controller');
const aiGenerationController = require('../../modules/questions/aiGeneration.controller');
const quizzesTeacherController = require('../../modules/quizzes/teacher.controller');
const communityTeacherController = require('../../modules/community/teacher.controller');
const paymentsTeacherController = require('../../modules/payments/teacher.controller');
const subscriptionsTeacherController = require('../../modules/subscriptions/teacher.controller');
const billingController = require('../../modules/subscriptions/billing.controller');
const usersTeacherController = require('../../modules/users/teacher.controller');
const dashboardsTeacherController = require('../../modules/dashboards/teacher.controller');
const reportsTeacherController = require('../../modules/reports/teacher.controller');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { aiGenerationLimiter, paymentPollLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.use(protect);
router.use(restrictTo('teacher'));

router.get('/dashboard', dashboardsTeacherController.getDashboardStats);
router.get('/categories', categoriesTeacherController.getCategories);
router.post('/categories', categoriesTeacherController.createCategory);
router.post('/ai/generate-questions', aiGenerationLimiter, aiGenerationController.generateQuestionsWithAI);
router.get('/subscription/me', subscriptionsTeacherController.getMySubscription);
router.get('/subscription/plans', subscriptionsTeacherController.getSubscriptionPlans);
router.post('/subscription/payments/zalopay/create', paymentsTeacherController.createZaloPaySubscriptionPayment);
router.get('/subscription/payments/:orderId', paymentPollLimiter, paymentsTeacherController.getTeacherPaymentStatus);
router.get('/subscription/payments', paymentsTeacherController.getTeacherPaymentHistory);
router.get('/billing/overview', billingController.getBillingOverview);
router.get('/billing/payments', billingController.getPaymentHistory);
router.get('/billing/credits', billingController.getCreditHistory);

router.get('/questions', questionsController.getQuestions);
router.get('/questions/:id', questionsController.getQuestion);
router.post('/questions', questionsController.createQuestion);
router.post('/questions/bulk-create', questionsController.bulkCreateQuestions);
router.patch('/questions/:id', questionsController.updateQuestion);
router.delete('/questions/:id', questionsController.deleteQuestion);

router.get('/quizzes', quizzesTeacherController.getQuizzes);
router.get('/community-contributions', communityTeacherController.getTeacherContributions);
router.get('/quizzes/:quizId/join-code', quizzesTeacherController.getQuizJoinCode);
router.post('/quizzes/:quizId/join-code', quizzesTeacherController.enableQuizJoinCode);
router.put('/quizzes/:quizId/join-code/disable', quizzesTeacherController.disableQuizJoinCode);
router.put('/quizzes/:quizId/submit-contribution', communityTeacherController.submitContribution);
router.put('/quizzes/:quizId/withdraw-contribution', communityTeacherController.withdrawContribution);
router.get('/quizzes/:id', quizzesTeacherController.getQuiz);
router.post('/quizzes', quizzesTeacherController.createQuiz);
router.patch('/quizzes/:id', quizzesTeacherController.updateQuiz);
router.delete('/quizzes/:id', quizzesTeacherController.deleteQuiz);
router.put('/quizzes/:id/questions', quizzesTeacherController.updateQuizQuestions);
router.put('/quizzes/:id/release-results', quizzesTeacherController.releaseQuizResults);

// Reports
router.get('/reports', reportsTeacherController.getReports);
router.get('/reports/:id/export', reportsTeacherController.exportQuizReport);
router.get('/reports/:quizId/security', reportsTeacherController.getQuizSecurityReport);
router.get('/reports/:quizId/security/:attemptId/events', reportsTeacherController.getQuizSecurityEvents);
router.get('/reports/:id/attempts', reportsTeacherController.getQuizAttempts);
router.post('/reports/:quizId/attempts/:attemptId/invalidate', reportsTeacherController.invalidateQuizAttempt);
router.get('/reports/:id/question-stats', reportsTeacherController.getQuizQuestionStats);

// Profile
router.get('/profile', usersTeacherController.getProfile);
router.post('/profile/avatar', usersTeacherController.uploadAvatar);
router.patch('/profile', usersTeacherController.updateProfile);

module.exports = router;
