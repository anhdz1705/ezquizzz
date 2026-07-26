const express = require('express');
const studentDashboardController = require('../../../controllers/studentDashboardController');

const router = express.Router();

router.get('/:code', studentDashboardController.publicJoinLookup);

module.exports = router;
