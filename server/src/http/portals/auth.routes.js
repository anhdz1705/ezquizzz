const express = require('express');
const authController = require('../../../controllers/authController');

const router = express.Router();

router.post('/login', authController.login);
router.post('/google-login', authController.googleLogin);
router.post('/register', authController.register);
router.post('/register/teacher', authController.registerTeacher);
router.post('/verify-email', authController.verifyEmail);
router.post('/resend-verification', authController.resendEmailVerification);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

module.exports = router;




