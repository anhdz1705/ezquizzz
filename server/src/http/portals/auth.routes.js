const express = require('express');
const authController = require('../../modules/auth/auth.controller');
const {
    accountRecoveryLimiter,
    authLimiter,
    registerLimiter,
} = require('../middleware/rateLimiters');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');

const router = express.Router();

// Limiter gắn trực tiếp vào route (không router.use) để giữ nguyên số nested
// middleware layer mà serverBootstrap.test.js snapshot.
router.post('/login', authLimiter, validate(schemas.authLogin), authController.login);
router.post('/google-login', authLimiter, validate(schemas.googleLogin), authController.googleLogin);
router.post('/register', registerLimiter, validate(schemas.registerStudent), authController.register);
router.post('/register/teacher', registerLimiter, validate(schemas.registerTeacher), authController.registerTeacher);
router.post('/verify-email', validate(schemas.token), authController.verifyEmail);
router.post('/resend-verification', accountRecoveryLimiter, validate(schemas.email), authController.resendEmailVerification);
router.post('/forgot-password', accountRecoveryLimiter, validate(schemas.email), authController.forgotPassword);
router.post('/reset-password', accountRecoveryLimiter, validate(schemas.resetPassword), authController.resetPassword);
router.post('/refresh', validate(schemas.empty), authController.refresh);
router.post('/logout', validate(schemas.empty), authController.logout);

module.exports = router;




