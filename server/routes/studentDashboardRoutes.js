const express = require('express');
const studentDashboardController = require('../controllers/studentDashboardController');

const router = express.Router();

router.get('/summary', studentDashboardController.getSummary);
router.get('/quizzes', studentDashboardController.getQuizzes);
router.get('/history', studentDashboardController.getHistory);
router.patch('/profile', studentDashboardController.updateProfile);
router.post('/profile/avatar', studentDashboardController.uploadAvatar);
router.patch('/profile/password', studentDashboardController.updatePassword);

module.exports = router;
