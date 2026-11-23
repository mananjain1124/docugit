const express = require('express');
const router = express.Router();
const versionController = require('../controllers/versionController');
const { authenticate, checkVersionAccess } = require('../middlewares/auth');
const { validateDiffQuery } = require('../middlewares/validate');

router.use(authenticate);

// Get diff between two versions (requires viewer access)
router.get('/diff', validateDiffQuery, checkVersionAccess('viewer'), versionController.getDiff);

// Get a single version with content (requires viewer access)
router.get('/:id', checkVersionAccess('viewer'), versionController.getVersion);

// Rollback to a version (requires editor access)
router.post('/:id/rollback', checkVersionAccess('editor'), versionController.rollback);

// Approve a version (requires approver access)
router.post('/:id/approve', checkVersionAccess('approver'), versionController.approve);

module.exports = router;
