const express = require('express');
const attemptsController = require('../../modules/attempts/attempts.controller');
const communityReviewController = require('../../modules/community/reviews.controller');
const joinController = require('../../modules/quizzes/join.controller');
const usersStudentController = require('../../modules/users/student.controller');
const dashboardsStudentController = require('../../modules/dashboards/student.controller');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { joinLookupLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

// All student dashboard routes require authentication
router.use(protect);
router.use(restrictTo('student'));

// Dashboard
router.get('/summary', dashboardsStudentController.getSummary);
router.get('/quizzes', dashboardsStudentController.getQuizzes);
router.get('/history', dashboardsStudentController.getHistory);
router.post('/join/lookup', joinLookupLimiter, joinController.lookupJoinCode);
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
router.get('/quiz/:id', attemptsController.getQuizInfo);
router.post('/quiz/:id/start', attemptsController.startQuiz);
router.post('/quiz/:id/submit', attemptsController.submitQuiz);
router.post('/quiz/save-answer', attemptsController.saveAnswer);
router.post('/quiz/heartbeat', attemptsController.recordQuizHeartbeat);
router.post('/quiz/security-event', attemptsController.logQuizSecurityEvent);
router.get('/quiz/review/:attemptId', attemptsController.reviewAttempt);

module.exports = router;
