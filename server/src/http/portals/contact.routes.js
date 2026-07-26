const express = require('express');
const contactController = require('../../modules/contact/contact.controller');

const router = express.Router();

router.post('/', contactController.submitContactMessage);

module.exports = router;
