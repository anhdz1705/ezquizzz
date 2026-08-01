const express = require('express');
const attemptsController = require('../../modules/attempts/attempts.controller');
const communityReviewController = require('../../modules/community/reviews.controller');
const joinController = require('../../modules/quizzes/join.controller');
const usersStudentController = require('../../modules/users/student.controller');
const dashboardsStudentController = require('../../modules/dashboards/student.controller');
const smartReviewController = require('../../modules/smart-review/smartReview.controller');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { joinLookupLimiter } = require('../middleware/rateLimiters');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');

const router = express.Router();

// All student dashboard routes require authentication
router.use(protect);
router.use(restrictTo('student'));

// Dashboard
router.get('/summary', dashboardsStudentController.getSummary);
router.get('/quizzes', dashboardsStudentController.getQuizzes);
router.get('/history', dashboardsStudentController.getHistory);
router.get('/smart-review', smartReviewController.getDueCards);
router.post('/smart-review/:cardId/answer', validate(schemas.smartReviewAnswer), smartReviewController.answerCard);
router.post('/join/lookup', joinLookupLimiter, validate(schemas.join), joinController.lookupJoinCode);
router.post('/join', validate(schemas.join), joinController.joinByCode);
router.get('/my-quizzes', dashboardsStudentController.getMyQuizzes);
router.get('/practice-quizzes', dashboardsStudentController.getPracticeQuizzes);
router.get('/practice-quizzes/:id', dashboardsStudentController.getPracticeQuizDetail);
router.get('/practice-quizzes/:quizId/reviews', communityReviewController.getReviews);
router.put('/practice-quizzes/:quizId/review', validate(schemas.communityReview), communityReviewController.saveReview);
router.delete('/practice-quizzes/:quizId/review', validate(schemas.empty), communityReviewController.deleteReview);

// Profile
router.patch('/profile', validate(schemas.studentProfile), usersStudentController.updateProfile);
router.post('/profile/avatar', validate(schemas.empty, { skipContentTypes: ['multipart/form-data'] }), usersStudentController.uploadAvatar);
router.patch('/profile/password', validate(schemas.studentPassword), usersStudentController.updatePassword);

// Quiz flow (real quiz taking)
router.get('/quiz/:id', attemptsController.getQuizInfo);
router.post('/quiz/:id/start', validate(schemas.startAttempt), attemptsController.startQuiz);
router.post('/quiz/:id/submit', validate(schemas.submitAttempt), attemptsController.submitQuiz);
router.post('/quiz/save-answer', validate(schemas.saveAnswer), attemptsController.saveAnswer);
router.post('/quiz/heartbeat', validate(schemas.heartbeat), attemptsController.recordQuizHeartbeat);
router.post('/quiz/security-event', validate(schemas.securityEvent), attemptsController.logQuizSecurityEvent);
router.get('/quiz/review/:attemptId', attemptsController.reviewAttempt);

module.exports = router;
