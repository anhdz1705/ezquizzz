const express = require('express');
const webhookController = require('../../modules/payments/webhook.controller');

const router = express.Router();

router.post('/zalopay/callback', webhookController.handleZaloPayCallback);

module.exports = router;
