const express = require('express');
const institutionController = require('../controllers/institutionController');

const router = express.Router();

router.get('/search', institutionController.searchInstitutions);
router.post('/verify-email-domain', institutionController.verifyEmailDomain);
router.post('/suggest', institutionController.suggestInstitution);
router.get('/:id', institutionController.getInstitution);

module.exports = router;
