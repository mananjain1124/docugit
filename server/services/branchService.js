const Branch = require('../models/Branch');
const Document = require('../models/Document');
const Version = require('../models/Version');
const { logAction } = require('./auditService');

/**
 * Ensure default 'main' branch exists for document
 */
async function ensureDefaultBranch(documentId, initialVersionId, userId) {
  let mainBranch = await Branch.findOne({ documentId, isDefault: true });

  if (!mainBranch) {
    mainBranch = await Branch.create({
      name: 'main',
      documentId,
      baseVersionId: initialVersionId,
      headVersionId: initialVersionId,
      createdBy: userId,
      isDefault: true,
    });
  }

  return mainBranch;
}

/**
 * Create a new branch from a base version or current HEAD
 */
async function createBranch(documentId, name, fromVersionId, userId) {
  const doc = await Document.findById(documentId);
  if (!doc) {
    const err = new Error('Document not found');
    err.statusCode = 404;
    throw err;
  }

  // Sanitize branch name: lowercase, trim
  const cleanName = name.trim().toLowerCase();

  // Reserved names check
  if (['diff', 'api', 'new'].includes(cleanName)) {
    const err = new Error(`Branch name "${cleanName}" is reserved`);
    err.statusCode = 400;
    throw err;
  }

  // Check if branch already exists
  const existing = await Branch.findOne({ documentId, name: cleanName });
  if (existing) {
    const err = new Error(`Branch "${cleanName}" already exists for this document`);
    err.statusCode = 409;
    throw err;
  }

  // Determine starting version
  let baseVersion;
  if (fromVersionId) {
    baseVersion = await Version.findById(fromVersionId);
    if (!baseVersion || baseVersion.documentId.toString() !== documentId.toString()) {
      const err = new Error('Base version not found for this document');
      err.statusCode = 404;
      throw err;
    }
  } else {
    // Default to document currentVersionId or default branch HEAD
    const defaultBranch = await Branch.findOne({ documentId, isDefault: true });
    const targetVersionId = defaultBranch?.headVersionId || doc.currentVersionId;

    if (!targetVersionId) {
      const err = new Error('No base version available to branch from');
      err.statusCode = 400;
      throw err;
    }

    baseVersion = await Version.findById(targetVersionId);
  }

  const branch = await Branch.create({
    name: cleanName,
    documentId,
    baseVersionId: baseVersion._id,
    headVersionId: baseVersion._id,
    createdBy: userId,
    isDefault: false,
  });

  await branch.populate([
    { path: 'createdBy', select: 'username email' },
    { path: 'headVersionId', select: 'versionNumber message author createdAt isApproved' },
    { path: 'baseVersionId', select: 'versionNumber message author createdAt' },
  ]);

  await logAction(documentId, 'BRANCH_CREATE', userId, {
    branchName: cleanName,
    baseVersionNumber: baseVersion.versionNumber,
    baseVersionId: baseVersion._id,
  });

  return branch;
}

/**
 * List all branches for a document
 */
async function listBranches(documentId) {
  // Ensure default branch exists if doc has versions
  const doc = await Document.findById(documentId);
  if (doc && doc.currentVersionId) {
    await ensureDefaultBranch(documentId, doc.currentVersionId, doc.createdBy);
  }

  return Branch.find({ documentId })
    .populate('createdBy', 'username email')
    .populate('headVersionId', 'versionNumber message author createdAt isApproved')
    .populate('baseVersionId', 'versionNumber message author createdAt')
    .sort({ isDefault: -1, updatedAt: -1 });
}

/**
 * Get single branch details with HEAD version content
 */
async function getBranch(documentId, branchName) {
  const branch = await Branch.findOne({ documentId, name: branchName.toLowerCase() })
    .populate('createdBy', 'username email')
    .populate({
      path: 'headVersionId',
      populate: { path: 'author', select: 'username email' },
    })
    .populate('baseVersionId', 'versionNumber message author createdAt');

  if (!branch) {
    const err = new Error(`Branch "${branchName}" not found`);
    err.statusCode = 404;
    throw err;
  }

  return branch;
}

/**
 * Delete a non-default branch
 */
async function deleteBranch(documentId, branchName, userId, isAdmin) {
  const branch = await Branch.findOne({ documentId, name: branchName.toLowerCase() });

  if (!branch) {
    const err = new Error(`Branch "${branchName}" not found`);
    err.statusCode = 404;
    throw err;
  }

  if (branch.isDefault) {
    const err = new Error('Cannot delete the default branch');
    err.statusCode = 400;
    throw err;
  }

  const doc = await Document.findById(documentId);
  const isOwner = doc.accessControl.owner.toString() === userId.toString();
  const isCreator = branch.createdBy.toString() === userId.toString();

  if (!isOwner && !isCreator && !isAdmin) {
    const err = new Error('Only the document owner or branch creator can delete this branch');
    err.statusCode = 403;
    throw err;
  }

  await Branch.findByIdAndDelete(branch._id);

  await logAction(documentId, 'BRANCH_DELETE', userId, {
    branchName: branch.name,
    headVersionNumber: branch.headVersionId,
  });

  return { message: `Branch "${branchName}" deleted successfully` };
}

module.exports = {
  ensureDefaultBranch,
  createBranch,
  listBranches,
  getBranch,
  deleteBranch,
};
