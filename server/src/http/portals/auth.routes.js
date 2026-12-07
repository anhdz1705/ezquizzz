const express = require('express');
const authController = require('../../modules/auth/auth.controller');
const {
    accountRecoveryLimiter,
    authLimiter,
    registerLimiter,
} = require('../middleware/rateLimiters');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

// Limiter gắn trực tiếp vào route (không router.use) để giữ nguyên số nested
// middleware layer mà serverBootstrap.test.js snapshot.
router.post('/login', authLimiter, validate(schemas.authLogin), authController.login);
router.post('/2fa/verify-login', authLimiter, validate(schemas.twoFactorLogin), authController.verifyAdminTwoFactorLogin);
router.post('/register', registerLimiter, validate(schemas.registerStudent), authController.register);
router.post('/register/teacher', registerLimiter, validate(schemas.registerTeacher), authController.registerTeacher);
router.post('/verify-email', validate(schemas.token), authController.verifyEmail);
router.post('/resend-verification', accountRecoveryLimiter, validate(schemas.email), authController.resendEmailVerification);
router.post('/forgot-password', accountRecoveryLimiter, validate(schemas.email), authController.forgotPassword);
router.post('/reset-password', accountRecoveryLimiter, validate(schemas.resetPassword), authController.resetPassword);
router.post('/change-password', protect, validate(schemas.changePassword), authController.changePassword);
router.post('/refresh', validate(schemas.sessionTokenBody), authController.refresh);
router.post('/logout', validate(schemas.sessionTokenBody), authController.logout);
router.get('/sessions', protect, authController.getSessions);
router.delete('/sessions/others', protect, validate(schemas.empty), authController.revokeOtherSessions);
router.delete('/sessions/:id', protect, validate(schemas.empty), authController.revokeSession);
router.get('/2fa/status', protect, restrictTo('admin'), authController.getTwoFactorStatus);
router.post('/2fa/setup', protect, restrictTo('admin'), validate(schemas.empty), authController.setupTwoFactor);
router.post('/2fa/enable', protect, restrictTo('admin'), validate(schemas.totpCode), authController.enableTwoFactor);
router.post('/2fa/disable', protect, restrictTo('admin'), validate(schemas.totpCode), authController.disableTwoFactor);

module.exports = router;




