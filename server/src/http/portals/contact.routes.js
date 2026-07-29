const express = require('express');
const contactController = require('../../modules/contact/contact.controller');
const { contactLimiter } = require('../middleware/rateLimiters');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');

const router = express.Router();

router.post('/', contactLimiter, validate(schemas.contact), contactController.submitContactMessage);

module.exports = router;
