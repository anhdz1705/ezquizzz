const express = require('express');
const joinController = require('../../modules/quizzes/join.controller');

const router = express.Router();

router.get('/:code', joinController.publicJoinLookup);

module.exports = router;
