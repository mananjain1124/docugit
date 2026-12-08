const Document = require('../models/Document');
const Version = require('../models/Version');
const { hasUserAccess } = require('../middlewares/auth');
const { logAction } = require('./auditService');
const { getDocumentStakeholders, notifyUsers } = require('./notificationService');
const { emitToDocument } = require('./socketService');

const WORKFLOW_STATES = [
  'Draft',
  'Submitted',
  'Under Review',
  'Approved',
  'Rejected',
  'Revision Required',
  'Published',
];

// Allowed state transitions and which document role is required
const TRANSITIONS = {
  Draft: {
    Submitted: 'editor',
  },
  Submitted: {
    'Under Review': 'approver',
    Draft: 'editor',
  },
  'Under Review': {
    Approved: 'approver',
    Rejected: 'approver',
    'Revision Required': 'approver',
  },
  'Revision Required': {
    Draft: 'editor',
    Submitted: 'editor',
  },
  Rejected: {
    Draft: 'editor',
    Submitted: 'editor',
  },
  Approved: {
    Published: 'approver',
    'Revision Required': 'approver',
  },
  Published: {
    Draft: 'owner',
  },
};

function getAllowedNextStates(currentStatus, doc, user) {
  const possible = TRANSITIONS[currentStatus] || {};
  return Object.entries(possible)
    .filter(([, requiredRole]) => hasUserAccess(doc, user, requiredRole))
    .map(([status]) => status);
}

async function transitionWorkflow(documentId, user, { targetStatus, comment = '', versionId = null }) {
  if (!WORKFLOW_STATES.includes(targetStatus)) {
    const err = new Error(`Invalid workflow status "${targetStatus}"`);
    err.statusCode = 400;
    throw err;
  }

  const doc = await Document.findById(documentId);
  if (!doc) {
    const err = new Error('Document not found');
    err.statusCode = 404;
    throw err;
  }

  const currentStatus = doc.workflowStatus || 'Draft';
  if (currentStatus === targetStatus) {
    const err = new Error(`Document is already in "${targetStatus}" state`);
    err.statusCode = 409;
    throw err;
  }

  const stateTransitions = TRANSITIONS[currentStatus] || {};
  const requiredRole = stateTransitions[targetStatus];
  if (!requiredRole) {
    const err = new Error(`Transition from "${currentStatus}" to "${targetStatus}" is not allowed`);
    err.statusCode = 400;
    throw err;
  }

  if (!hasUserAccess(doc, user, requiredRole)) {
    const err = new Error(`Requires "${requiredRole}" permission to transition document to "${targetStatus}"`);
    err.statusCode = 403;
    throw err;
  }

  const targetVersionId = versionId || doc.currentVersionId;

  if (targetStatus === 'Approved' && targetVersionId) {
    await Version.findByIdAndUpdate(targetVersionId, { isApproved: true });
  }

  if (targetStatus === 'Published') {
    doc.publishedVersionId = targetVersionId;
    doc.publishedAt = new Date();
    if (targetVersionId) {
      await Version.findByIdAndUpdate(targetVersionId, { isApproved: true });
    }
  }

  doc.workflowStatus = targetStatus;
  doc.workflowHistory.push({
    status: targetStatus,
    changedBy: user._id,
    comment: (comment || '').trim(),
    versionId: targetVersionId,
  });

  await doc.save();

  await logAction(documentId, 'WORKFLOW_TRANSITION', user._id, {
    fromStatus: currentStatus,
    toStatus: targetStatus,
    comment: (comment || '').trim(),
    versionId: targetVersionId,
  });

  const populatedDoc = await Document.findById(documentId)
    .populate('workflowHistory.changedBy', 'username email')
    .populate('publishedVersionId', 'versionNumber message');

  emitToDocument(documentId, 'doc:workflow-updated', {
    documentId,
    workflowStatus: populatedDoc.workflowStatus,
    workflowHistory: populatedDoc.workflowHistory,
    publishedVersionId: populatedDoc.publishedVersionId,
  });

  const { userIds } = await getDocumentStakeholders(documentId);
  await notifyUsers({
    recipientIds: userIds,
    actorId: user._id,
    documentId,
    type: 'WORKFLOW_UPDATED',
    title: `Workflow: ${targetStatus}`,
    message: `"${doc.title}" moved from ${currentStatus} to ${targetStatus} by ${user.username}`,
    link: `/document/${documentId}`,
  });

  return populatedDoc;
}

module.exports = {
  WORKFLOW_STATES,
  TRANSITIONS,
  getAllowedNextStates,
  transitionWorkflow,
};
