const express = require('express');
const studentDashboardController = require('../controllers/studentDashboardController');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

// All student dashboard routes require authentication
router.use(protect);

// Dashboard
router.get('/summary', studentDashboardController.getSummary);
router.get('/quizzes', studentDashboardController.getQuizzes);
router.get('/history', studentDashboardController.getHistory);

// Profile
router.patch('/profile', studentDashboardController.updateProfile);
router.post('/profile/avatar', studentDashboardController.uploadAvatar);
router.patch('/profile/password', studentDashboardController.updatePassword);

// Quiz flow (real quiz taking)
router.get('/quiz/:id', studentDashboardController.getQuizInfo);
router.post('/quiz/:id/start', studentDashboardController.startQuiz);
router.post('/quiz/:id/submit', studentDashboardController.submitQuiz);
router.post('/quiz/save-answer', studentDashboardController.saveAnswer);
router.get('/quiz/review/:attemptId', studentDashboardController.reviewAttempt);

module.exports = router;
