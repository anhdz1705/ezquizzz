const express = require('express');
const webhookController = require('../../modules/payments/webhook.controller');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');

const router = express.Router();

router.post('/zalopay/callback', validate(schemas.paymentCallback), webhookController.handleZaloPayCallback);

module.exports = router;
