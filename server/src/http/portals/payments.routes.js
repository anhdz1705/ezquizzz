const express = require('express');
const paymentController = require('../../../controllers/paymentController');

const router = express.Router();

router.post('/zalopay/callback', paymentController.handleZaloPayCallback);

module.exports = router;
