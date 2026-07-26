const express = require('express');
const contactController = require('../../modules/contact/contact.controller');
const { contactLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.post('/', contactLimiter, contactController.submitContactMessage);

module.exports = router;
