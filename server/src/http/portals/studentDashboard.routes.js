const express = require('express');
const studentDashboardController = require('../../../controllers/studentDashboardController');
const communityReviewController = require('../../modules/community/reviews.controller');
const joinController = require('../../modules/quizzes/join.controller');
const usersStudentController = require('../../modules/users/student.controller');
const dashboardsStudentController = require('../../modules/dashboards/student.controller');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

// All student dashboard routes require authentication
router.use(protect);
router.use(restrictTo('student'));

// Dashboard
router.get('/summary', dashboardsStudentController.getSummary);
router.get('/quizzes', dashboardsStudentController.getQuizzes);
router.get('/history', dashboardsStudentController.getHistory);
router.post('/join/lookup', joinController.lookupJoinCode);
router.post('/join', joinController.joinByCode);
router.get('/my-quizzes', dashboardsStudentController.getMyQuizzes);
router.get('/practice-quizzes', dashboardsStudentController.getPracticeQuizzes);
router.get('/practice-quizzes/:id', dashboardsStudentController.getPracticeQuizDetail);
router.get('/practice-quizzes/:quizId/reviews', communityReviewController.getReviews);
router.put('/practice-quizzes/:quizId/review', communityReviewController.saveReview);
router.delete('/practice-quizzes/:quizId/review', communityReviewController.deleteReview);

// Profile
router.patch('/profile', usersStudentController.updateProfile);
router.post('/profile/avatar', usersStudentController.uploadAvatar);
router.patch('/profile/password', usersStudentController.updatePassword);

// Quiz flow (real quiz taking)
router.get('/quiz/:id', studentDashboardController.getQuizInfo);
router.post('/quiz/:id/start', studentDashboardController.startQuiz);
router.post('/quiz/:id/submit', studentDashboardController.submitQuiz);
router.post('/quiz/save-answer', studentDashboardController.saveAnswer);
router.post('/quiz/security-event', studentDashboardController.logQuizSecurityEvent);
router.get('/quiz/review/:attemptId', studentDashboardController.reviewAttempt);

module.exports = router;
