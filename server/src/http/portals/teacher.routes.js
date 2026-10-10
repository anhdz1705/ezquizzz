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
const teacherOutcomesController = require('../../modules/outcomes/teacher.controller');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { aiGenerationLimiter, paymentPollLimiter } = require('../middleware/rateLimiters');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');

const router = express.Router();

router.use(protect);
router.use(restrictTo('teacher'));

router.get('/dashboard', dashboardsTeacherController.getDashboardStats);
router.get('/categories', categoriesTeacherController.getCategories);
router.post('/categories', validate(schemas.teacherCategory), categoriesTeacherController.createCategory);
router.post('/ai/generate-questions', aiGenerationLimiter, validate(schemas.aiGenerate), aiGenerationController.generateQuestionsWithAI);
router.get('/subscription/me', subscriptionsTeacherController.getMySubscription);
router.get('/subscription/plans', subscriptionsTeacherController.getSubscriptionPlans);
router.post('/subscription/payments/zalopay/create', validate(schemas.createPayment), paymentsTeacherController.createZaloPaySubscriptionPayment);
router.get('/subscription/payments/:orderId', paymentPollLimiter, paymentsTeacherController.getTeacherPaymentStatus);
router.get('/subscription/payments', paymentsTeacherController.getTeacherPaymentHistory);
router.get('/billing/overview', billingController.getBillingOverview);
router.get('/billing/payments', billingController.getPaymentHistory);
router.get('/billing/credits', billingController.getCreditHistory);

router.get('/questions', questionsController.getQuestions);
router.get('/questions/:id', questionsController.getQuestion);
router.post('/questions', validate(schemas.question), questionsController.createQuestion);
router.post('/questions/import-csv', validate(schemas.empty, { skipContentTypes: ['text/csv', 'application/csv'] }), questionsController.importQuestionsCsv);
router.post('/questions/bulk-create', validate(schemas.bulkQuestions), questionsController.bulkCreateQuestions);
router.post('/questions/bulk-assign-clo', validate(schemas.bulkAssignClo), questionsController.bulkAssignClo);
router.patch('/questions/:id', validate(schemas.question), questionsController.updateQuestion);
router.delete('/questions/:id', validate(schemas.empty), questionsController.deleteQuestion);

router.get('/quizzes', quizzesTeacherController.getQuizzes);
router.get('/community-contributions', communityTeacherController.getTeacherContributions);
router.get('/quizzes/:quizId/join-code', quizzesTeacherController.getQuizJoinCode);
router.post('/quizzes/:quizId/join-code', validate(schemas.joinCodeOptions), quizzesTeacherController.enableQuizJoinCode);
router.put('/quizzes/:quizId/join-code/disable', validate(schemas.empty), quizzesTeacherController.disableQuizJoinCode);
router.put('/quizzes/:quizId/submit-contribution', validate(schemas.contribution), communityTeacherController.submitContribution);
router.put('/quizzes/:quizId/withdraw-contribution', validate(schemas.empty), communityTeacherController.withdrawContribution);
router.post('/quizzes/blueprint/availability', validate(schemas.blueprintAvailability), quizzesTeacherController.checkBlueprintAvailability);
router.post('/quizzes/blueprint/sample-preview', validate(schemas.blueprintSamplePreview), quizzesTeacherController.generateSamplePreview);
router.get('/quizzes/:id', quizzesTeacherController.getQuiz);
router.get('/quizzes/:id/clo-matrix', quizzesTeacherController.getQuizCloMatrix);
router.post('/quizzes', validate(schemas.createQuiz), quizzesTeacherController.createQuiz);
router.patch('/quizzes/:id', validate(schemas.updateQuiz), quizzesTeacherController.updateQuiz);
router.delete('/quizzes/:id', validate(schemas.empty), quizzesTeacherController.deleteQuiz);
router.put('/quizzes/:id/questions', validate(schemas.quizQuestions), quizzesTeacherController.updateQuizQuestions);
router.put('/quizzes/:id/release-results', validate(schemas.empty), quizzesTeacherController.releaseQuizResults);

// Reports
router.get('/reports', reportsTeacherController.getReports);
router.get('/reports/:id/export', reportsTeacherController.exportQuizReport);
router.get('/reports/:quizId/security', reportsTeacherController.getQuizSecurityReport);
router.get('/reports/:quizId/security/:attemptId/events', reportsTeacherController.getQuizSecurityEvents);
router.get('/reports/:id/attempts', reportsTeacherController.getQuizAttempts);
router.post('/reports/:quizId/attempts/:attemptId/invalidate', validate(schemas.invalidateAttempt), reportsTeacherController.invalidateQuizAttempt);
router.get('/reports/:id/question-stats', reportsTeacherController.getQuizQuestionStats);
router.get('/reports/:quizId/item-analysis', reportsTeacherController.getQuizItemAnalysis);
router.get('/reports/:quizId/monitor', reportsTeacherController.getExamRoomMonitor);
router.get('/reports/:quizId/monitor/stream', reportsTeacherController.streamExamRoomMonitor);

// Profile
router.get('/profile', usersTeacherController.getProfile);
router.post('/profile/avatar', validate(schemas.empty, { skipContentTypes: ['multipart/form-data'] }), usersTeacherController.uploadAvatar);
router.patch('/profile', validate(schemas.teacherProfile), usersTeacherController.updateProfile);

// Courses & Learning Outcomes (CLO)
router.get('/courses', teacherOutcomesController.getCourses);
router.post('/courses', validate(schemas.createCourse), teacherOutcomesController.createCourse);
router.get('/courses/:id', teacherOutcomesController.getCourse);
router.patch('/courses/:id', validate(schemas.updateCourse), teacherOutcomesController.updateCourse);
router.delete('/courses/:id', validate(schemas.empty), teacherOutcomesController.deleteCourse);

router.get('/courses/:courseId/clos', teacherOutcomesController.getCourseClos);
router.post('/courses/:courseId/clos', validate(schemas.createClo), teacherOutcomesController.createClo);
router.patch('/clos/:id', validate(schemas.updateClo), teacherOutcomesController.updateClo);
router.delete('/clos/:id', validate(schemas.empty), teacherOutcomesController.deleteClo);
router.put('/courses/:courseId/clos/order', validate(schemas.reorderClos), teacherOutcomesController.reorderClos);

router.get('/courses/:courseId/components', teacherOutcomesController.getComponents);
router.post('/courses/:courseId/components', validate(schemas.createAssessmentComponent), teacherOutcomesController.createComponent);
router.patch('/components/:id', validate(schemas.updateAssessmentComponent), teacherOutcomesController.updateComponent);
router.delete('/components/:id', validate(schemas.empty), teacherOutcomesController.deleteComponent);

router.get('/courses/:courseId/alignment', teacherOutcomesController.getAlignment);
router.get('/courses/:courseId/attainment', teacherOutcomesController.getCourseAttainment);
router.get('/courses/:courseId/attainment/export', teacherOutcomesController.exportCourseAttainment);
router.get('/quizzes/:quizId/clo-report', teacherOutcomesController.getQuizCloAttainment);

module.exports = router;
