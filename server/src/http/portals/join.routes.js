const express = require('express');
const joinController = require('../../modules/quizzes/join.controller');
const { joinLookupLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.get('/:code', joinLookupLimiter, joinController.publicJoinLookup);

module.exports = router;
