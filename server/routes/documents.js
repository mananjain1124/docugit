const express = require('express');
const router = express.Router();
const docController = require('../controllers/documentController');
const branchController = require('../controllers/branchController');
const { authenticate, checkDocumentAccess } = require('../middlewares/auth');
const { validateCreateDocument, validateCreateVersion, upload } = require('../middlewares/validate');

// All document routes require authentication
router.use(authenticate);

// Create document (text content)
router.post('/', validateCreateDocument, docController.createDocument);

// Upload document (file: .txt or .pdf)
router.post('/upload', upload.single('file'), docController.uploadDocument);

// List user's documents
router.get('/my', docController.listMyDocuments);

// List public documents
router.get('/public', docController.listPublicDocuments);

// Get pending access requests (owner only technically, but handled in controller)
router.get('/access-requests/pending', docController.getPendingRequestsForOwner);

// Approve access request
router.post('/access-requests/:requestId/approve', docController.approveAccessRequest);

// Reject access request
router.post('/access-requests/:requestId/reject', docController.rejectAccessRequest);

// Request access to document (viewer requests access)
// Needs to come before :id routes if we use a specific prefix to avoid matching "access-requests" as an ID
router.post('/:id/request-access', docController.requestAccess);

// Get single document
router.get('/:id', checkDocumentAccess('viewer'), docController.getDocument);

// Get document insights
router.get('/:id/insights', docController.getDocumentInsights);

// Create new version
router.post('/:id/version', checkDocumentAccess('editor'), validateCreateVersion, docController.createNewVersion);

// Get version history
router.get('/:id/versions', checkDocumentAccess('viewer'), docController.getVersions);

// Update access control (owner only)
router.post('/:id/access', checkDocumentAccess('owner'), docController.updateAccess);

// Get audit log
router.get('/:id/audit', checkDocumentAccess('viewer'), docController.getAuditLog);

// Branch routes
router.get('/:id/branches', checkDocumentAccess('viewer'), branchController.listBranches);
router.post('/:id/branches', checkDocumentAccess('editor'), branchController.createBranch);
router.get('/:id/branches/:branchName', checkDocumentAccess('viewer'), branchController.getBranch);
router.delete('/:id/branches/:branchName', checkDocumentAccess('editor'), branchController.deleteBranch);

module.exports = router;
