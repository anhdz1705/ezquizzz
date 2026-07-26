const express = require('express');
const authController = require('../../modules/auth/auth.controller');
const {
    accountRecoveryLimiter,
    authLimiter,
    registerLimiter,
} = require('../middleware/rateLimiters');

const router = express.Router();

// Limiter gắn trực tiếp vào route (không router.use) để giữ nguyên số nested
// middleware layer mà serverBootstrap.test.js snapshot.
router.post('/login', authLimiter, authController.login);
router.post('/google-login', authLimiter, authController.googleLogin);
router.post('/register', registerLimiter, authController.register);
router.post('/register/teacher', registerLimiter, authController.registerTeacher);
router.post('/verify-email', authController.verifyEmail);
router.post('/resend-verification', accountRecoveryLimiter, authController.resendEmailVerification);
router.post('/forgot-password', accountRecoveryLimiter, authController.forgotPassword);
router.post('/reset-password', accountRecoveryLimiter, authController.resetPassword);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

module.exports = router;




