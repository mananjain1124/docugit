const Document = require('../models/Document');
const Version = require('../models/Version');
const Branch = require('../models/Branch');
const { ensureDefaultBranch } = require('./branchService');
const { logAction } = require('./auditService');
const { getDocumentStakeholders, notifyUsers } = require('./notificationService');
const { emitToDocument } = require('./socketService');

/**
 * Create the initial version when a document is first created
 */
async function createInitialVersion(documentId, content, authorId, message = 'Initial version') {
  const version = await Version.create({
    documentId,
    versionNumber: 1,
    content,
    author: authorId,
    parentVersionId: null,
    branchName: 'main',
    message,
  });

  await Document.findByIdAndUpdate(documentId, {
    currentVersionId: version._id,
    $push: { versions: version._id },
  });

  // Ensure default 'main' branch exists
  await ensureDefaultBranch(documentId, version._id, authorId);

  await logAction(documentId, 'CREATE', authorId, {
    versionId: version._id,
    versionNumber: 1,
    branchName: 'main',
    message,
  });

  return version;
}

/**
 * Create a new version for an existing document on a specific branch
 */
async function createVersion(documentId, content, authorId, message, branchName = 'main') {
  const doc = await Document.findById(documentId);
  if (!doc) throw new Error('Document not found');

  const cleanBranch = (branchName || 'main').trim().toLowerCase();

  // Find or automatically provision default branch
  let branch = await Branch.findOne({ documentId, name: cleanBranch });
  if (!branch) {
    if (cleanBranch === 'main') {
      branch = await ensureDefaultBranch(documentId, doc.currentVersionId, doc.createdBy);
    } else {
      const err = new Error(`Branch "${cleanBranch}" does not exist`);
      err.statusCode = 404;
      throw err;
    }
  }

  // Check for duplicate content against the current HEAD of this branch
  if (branch.headVersionId) {
    const headVersion = await Version.findById(branch.headVersionId);
    if (headVersion && headVersion.content === content) {
      const err = new Error('Content is identical to the current branch version');
      err.statusCode = 409;
      throw err;
    }
  }

  const latestVersion = await Version.findOne({ documentId })
    .sort({ versionNumber: -1 })
    .select('versionNumber');

  const nextNumber = latestVersion ? latestVersion.versionNumber + 1 : 1;

  const version = await Version.create({
    documentId,
    versionNumber: nextNumber,
    content,
    author: authorId,
    parentVersionId: branch.headVersionId || doc.currentVersionId,
    branchName: cleanBranch,
    message,
  });

  // Advance branch HEAD
  branch.headVersionId = version._id;
  await branch.save();

  // If this is the default branch (or matches document defaultBranch), update doc.currentVersionId
  const isDefaultBranch = branch.isDefault || cleanBranch === (doc.defaultBranch || 'main');
  const updateFields = {
    $push: { versions: version._id },
  };
  if (isDefaultBranch) {
    updateFields.currentVersionId = version._id;
  }
  await Document.findByIdAndUpdate(documentId, updateFields);

  await logAction(documentId, 'EDIT', authorId, {
    versionId: version._id,
    versionNumber: nextNumber,
    branchName: cleanBranch,
    message,
  });

  emitToDocument(documentId, 'doc:version-created', {
    documentId,
    versionId: version._id,
    versionNumber: nextNumber,
    branchName: cleanBranch,
  });

  const { userIds } = await getDocumentStakeholders(documentId);
  await notifyUsers({
    recipientIds: userIds,
    actorId: authorId,
    documentId,
    type: 'VERSION_CREATED',
    title: `New version v${nextNumber} (${cleanBranch})`,
    message: `"${doc.title}": ${message}`,
    link: `/document/${documentId}`,
  });

  return version;
}

/**
 * Rollback to a specific version (creates a NEW version with old content on the active branch)
 */
async function rollbackToVersion(documentId, targetVersionId, userId, branchName = null) {
  const doc = await Document.findById(documentId);
  if (!doc) throw new Error('Document not found');

  const targetVersion = await Version.findById(targetVersionId);
  if (!targetVersion) throw new Error('Target version not found');
  if (targetVersion.documentId.toString() !== documentId) {
    throw new Error('Version does not belong to this document');
  }

  const targetBranch = (branchName || targetVersion.branchName || doc.defaultBranch || 'main').trim().toLowerCase();
  let branch = await Branch.findOne({ documentId, name: targetBranch });
  if (!branch && targetBranch === 'main') {
    branch = await ensureDefaultBranch(documentId, doc.currentVersionId, doc.createdBy);
  }

  // Prevent rollback to current HEAD of that branch
  const activeHead = branch?.headVersionId || doc.currentVersionId;
  if (activeHead && activeHead.toString() === targetVersionId) {
    const err = new Error('Cannot rollback to the current version');
    err.statusCode = 409;
    throw err;
  }

  const message = `Rollback to v${targetVersion.versionNumber}`;
  const newVersion = await createVersion(documentId, targetVersion.content, userId, message, targetBranch);

  await logAction(documentId, 'ROLLBACK', userId, {
    fromVersionId: activeHead,
    toVersionId: targetVersionId,
    newVersionId: newVersion._id,
    versionNumber: newVersion.versionNumber,
    branchName: targetBranch,
  });

  return newVersion;
}

/**
 * Approve a specific version (approver only)
 */
async function approveVersion(versionId, userId) {
  const version = await Version.findById(versionId);
  if (!version) throw new Error('Version not found');

  if (version.isApproved) {
    const err = new Error('Version is already approved');
    err.statusCode = 409;
    throw err;
  }

  version.isApproved = true;
  await version.save();

  await logAction(version.documentId, 'APPROVE', userId, {
    versionId: version._id,
    versionNumber: version.versionNumber,
    branchName: version.branchName,
  });

  emitToDocument(version.documentId, 'doc:version-approved', {
    documentId: version.documentId,
    versionId: version._id,
    versionNumber: version.versionNumber,
  });

  const { doc, userIds } = await getDocumentStakeholders(version.documentId);
  if (doc) {
    await notifyUsers({
      recipientIds: [version.author, ...userIds],
      actorId: userId,
      documentId: version.documentId,
      type: 'VERSION_APPROVED',
      title: `Version v${version.versionNumber} Approved`,
      message: `"${doc.title}" v${version.versionNumber} has been approved`,
      link: `/document/${version.documentId}`,
    });
  }

  return version;
}

module.exports = {
  createInitialVersion,
  createVersion,
  rollbackToVersion,
  approveVersion,
};
