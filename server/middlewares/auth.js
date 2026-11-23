const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Document = require('../models/Document');
const Version = require('../models/Version');

/**
 * Authenticate — verify JWT and attach user to request
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ error: 'User no longer exists' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    next(err);
  }
}

/**
 * Authorize — check global user role
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

/**
 * Helper: Pure RBAC evaluator based on document ACL and user attributes.
 * Global user role ('editor'/'approver') does NOT grant universal document privileges.
 */
function hasUserAccess(doc, user, accessLevel) {
  const userId = user._id.toString();
  const isOwner = doc.accessControl?.owner?.toString() === userId;
  const isEditor = doc.accessControl?.editors?.some((e) => (e._id || e).toString() === userId);
  const isViewer = doc.accessControl?.viewers?.some((v) => (v._id || v).toString() === userId);
  const isApprover = doc.accessControl?.approvers?.some((a) => (a._id || a).toString() === userId);
  const isAdmin = user.role === 'admin';
  const isPublic = doc.visibility === 'public';

  switch (accessLevel) {
    case 'viewer':
      return isPublic || isOwner || isEditor || isViewer || isApprover || isAdmin;
    case 'editor':
      return isOwner || isEditor || isAdmin;
    case 'approver':
      return isOwner || isApprover || isAdmin;
    case 'owner':
      return isOwner || isAdmin;
    default:
      return false;
  }
}

/**
 * Check per-document access control
 * accessLevel: 'viewer' | 'editor' | 'approver' | 'owner'
 */
function checkDocumentAccess(accessLevel) {
  return async (req, res, next) => {
    try {
      const docId = req.params.id || req.params.docId;
      const doc = await Document.findById(docId);

      if (!doc) {
        return res.status(404).json({ error: 'Document not found' });
      }

      if (!hasUserAccess(doc, req.user, accessLevel)) {
        return res.status(403).json({ error: 'You do not have access to this document' });
      }

      req.document = doc;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Check version-level access control
 * Resolves the parent document from the version ID or diff version IDs,
 * then checks the requested accessLevel ('viewer', 'editor', 'approver', 'owner')
 */
function checkVersionAccess(accessLevel) {
  return async (req, res, next) => {
    try {
      // 1. Check for diff route query params
      if (req.query.version1 && req.query.version2) {
        const [v1, v2] = await Promise.all([
          Version.findById(req.query.version1),
          Version.findById(req.query.version2),
        ]);

        if (!v1 || !v2) {
          return res.status(404).json({ error: 'One or both versions not found' });
        }

        if (v1.documentId.toString() !== v2.documentId.toString()) {
          return res.status(400).json({ error: 'Versions must belong to the same document' });
        }

        const doc = await Document.findById(v1.documentId);
        if (!doc) {
          return res.status(404).json({ error: 'Document not found' });
        }

        if (!hasUserAccess(doc, req.user, accessLevel)) {
          return res.status(403).json({ error: 'You do not have permission to view diffs for this document' });
        }

        req.document = doc;
        req.version1 = v1;
        req.version2 = v2;
        return next();
      }

      // 2. Standard single version routes (/:id, /:id/rollback, /:id/approve)
      const versionId = req.params.id;
      if (!versionId) {
        return res.status(400).json({ error: 'Version ID required' });
      }

      const version = await Version.findById(versionId);
      if (!version) {
        return res.status(404).json({ error: 'Version not found' });
      }

      const doc = await Document.findById(version.documentId);
      if (!doc) {
        return res.status(404).json({ error: 'Document not found' });
      }

      if (!hasUserAccess(doc, req.user, accessLevel)) {
        return res.status(403).json({ error: 'You do not have permission to perform this action on this version' });
      }

      req.document = doc;
      req.targetVersion = version;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  authenticate,
  authorize,
  checkDocumentAccess,
  checkVersionAccess,
  hasUserAccess,
};
