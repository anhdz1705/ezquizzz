const express = require('express');
const teacherRequestController = require('../controllers/teacherRequestController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/send-verification-code', teacherRequestController.sendVerificationCode);
router.post('/verify-email', teacherRequestController.verifyEmail);
router.post('/submit', teacherRequestController.submitVerificationRequest);
router.get('/status', protect, restrictTo('teacher'), teacherRequestController.getRequestStatus);
router.put('/:id/supplement', protect, restrictTo('teacher'), teacherRequestController.supplementRequest);

// Backward-compatible route for the old simple request form.
router.post('/', teacherRequestController.submitRequest);

module.exports = router;
