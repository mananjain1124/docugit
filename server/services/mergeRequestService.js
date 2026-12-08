const MergeRequest = require('../models/MergeRequest');
const Branch = require('../models/Branch');
const Document = require('../models/Document');
const Version = require('../models/Version');
const Comment = require('../models/Comment');
const { threeWayMerge, hasConflictMarkers } = require('../utils/mergeEngine');
const { computeDiff } = require('../utils/diffEngine');
const { logAction } = require('./auditService');
const { getDocumentStakeholders, notifyUsers } = require('./notificationService');
const { emitToDocument } = require('./socketService');
const { hasUserAccess } = require('../middlewares/auth');

/**
 * Walk parentVersionId chains to find Lowest Common Ancestor between two versions.
 */
async function findCommonAncestorVersion(sourceHeadId, targetHeadId, fallbackBaseId) {
  if (!sourceHeadId || !targetHeadId) {
    return fallbackBaseId ? Version.findById(fallbackBaseId) : null;
  }

  const targetAncestors = new Set();
  let currTargetId = targetHeadId;
  let hops = 0;

  while (currTargetId && hops < 500) {
    targetAncestors.add(currTargetId.toString());
    const ver = await Version.findById(currTargetId)
      .select('parentVersionId mergeMetadata.secondParentVersionId')
      .lean();
    if (!ver) break;
    if (ver.mergeMetadata?.secondParentVersionId) {
      targetAncestors.add(ver.mergeMetadata.secondParentVersionId.toString());
    }
    currTargetId = ver.parentVersionId;
    hops++;
  }

  let currSourceId = sourceHeadId;
  hops = 0;
  while (currSourceId && hops < 500) {
    if (targetAncestors.has(currSourceId.toString())) {
      return Version.findById(currSourceId);
    }
    const ver = await Version.findById(currSourceId).select('parentVersionId').lean();
    if (!ver) break;
    currSourceId = ver.parentVersionId;
    hops++;
  }

  return fallbackBaseId ? Version.findById(fallbackBaseId) : null;
}

/**
 * Create a new Merge Request from sourceBranch -> targetBranch
 */
async function createMergeRequest({
  documentId,
  title,
  description = '',
  sourceBranch,
  targetBranch = 'main',
  reviewers = [],
  userId,
}) {
  const doc = await Document.findById(documentId);
  if (!doc) {
    const err = new Error('Document not found');
    err.statusCode = 404;
    throw err;
  }

  const cleanSource = (sourceBranch || '').trim().toLowerCase();
  const cleanTarget = (targetBranch || doc.defaultBranch || 'main').trim().toLowerCase();

  if (!cleanSource || !cleanTarget) {
    const err = new Error('Source and target branches are required');
    err.statusCode = 400;
    throw err;
  }

  if (cleanSource === cleanTarget) {
    const err = new Error('Source and target branches must be different');
    err.statusCode = 400;
    throw err;
  }

  const [srcBranchDoc, tgtBranchDoc] = await Promise.all([
    Branch.findOne({ documentId, name: cleanSource }),
    Branch.findOne({ documentId, name: cleanTarget }),
  ]);

  if (!srcBranchDoc) {
    const err = new Error(`Source branch "${cleanSource}" not found`);
    err.statusCode = 404;
    throw err;
  }
  if (!tgtBranchDoc) {
    const err = new Error(`Target branch "${cleanTarget}" not found`);
    err.statusCode = 404;
    throw err;
  }

  const duplicateOpen = await MergeRequest.findOne({
    documentId,
    sourceBranch: cleanSource,
    targetBranch: cleanTarget,
    status: { $in: ['open', 'approved', 'changes_requested'] },
  });
  if (duplicateOpen) {
    const err = new Error(`An active Merge Request (#${duplicateOpen.mrNumber}) already exists for "${cleanSource}" -> "${cleanTarget}"`);
    err.statusCode = 409;
    throw err;
  }

  const [sourceVersion, targetVersion, baseVersion] = await Promise.all([
    Version.findById(srcBranchDoc.headVersionId),
    Version.findById(tgtBranchDoc.headVersionId),
    findCommonAncestorVersion(srcBranchDoc.headVersionId, tgtBranchDoc.headVersionId, srcBranchDoc.baseVersionId),
  ]);

  const mergePreview = threeWayMerge(
    baseVersion?.content || '',
    sourceVersion?.content || '',
    targetVersion?.content || '',
    { source: cleanSource, target: cleanTarget }
  );

  const lastMr = await MergeRequest.findOne({ documentId }).sort({ mrNumber: -1 }).select('mrNumber').lean();
  const mrNumber = lastMr ? lastMr.mrNumber + 1 : 1;

  const mr = await MergeRequest.create({
    documentId,
    mrNumber,
    title: title.trim(),
    description: description.trim(),
    sourceBranch: cleanSource,
    targetBranch: cleanTarget,
    baseVersionId: baseVersion?._id || srcBranchDoc.baseVersionId,
    sourceVersionId: sourceVersion?._id || srcBranchDoc.headVersionId,
    targetVersionId: targetVersion?._id || tgtBranchDoc.headVersionId,
    createdBy: userId,
    reviewers,
    hasConflicts: mergePreview.hasConflicts,
    conflictCount: mergePreview.conflicts.length,
  });

  await logAction(documentId, 'MR_CREATE', userId, {
    mergeRequestId: mr._id,
    mrNumber,
    sourceBranch: cleanSource,
    targetBranch: cleanTarget,
    hasConflicts: mergePreview.hasConflicts,
  });

  const populated = await MergeRequest.findById(mr._id)
    .populate('createdBy', 'username email')
    .populate('reviewers', 'username email')
    .populate('sourceVersionId', 'versionNumber message')
    .populate('targetVersionId', 'versionNumber message');

  emitToDocument(documentId, 'doc:mr-updated', { documentId, mergeRequest: populated });

  const { userIds } = await getDocumentStakeholders(documentId);
  await notifyUsers({
    recipientIds: [...userIds, ...reviewers],
    actorId: userId,
    documentId,
    type: 'MR_CREATED',
    title: `New Merge Request #${mrNumber}`,
    message: `"${mr.title}" (${cleanSource} -> ${cleanTarget}) on "${doc.title}"`,
    link: `/document/${documentId}`,
  });

  return populated;
}

/**
 * List Merge Requests for a document
 */
async function listMergeRequests(documentId, status = null) {
  const filter = { documentId };
  if (status && status !== 'all') {
    filter.status = status;
  }

  return MergeRequest.find(filter)
    .populate('createdBy', 'username email')
    .populate('reviewers', 'username email')
    .populate('mergedBy', 'username email')
    .populate('sourceVersionId', 'versionNumber message')
    .populate('targetVersionId', 'versionNumber message')
    .populate('mergedVersionId', 'versionNumber message')
    .populate('decisions.user', 'username email')
    .sort({ mrNumber: -1 });
}

/**
 * Get live 3-way merge preview & diff for a Merge Request
 */
async function getMergeRequestDetail(documentId, mrId) {
  const mr = await MergeRequest.findOne({ _id: mrId, documentId })
    .populate('createdBy', 'username email')
    .populate('reviewers', 'username email')
    .populate('mergedBy', 'username email')
    .populate('mergedVersionId', 'versionNumber message')
    .populate('decisions.user', 'username email');

  if (!mr) {
    const err = new Error('Merge request not found');
    err.statusCode = 404;
    throw err;
  }

  let sourceVersion = null;
  let targetVersion = null;
  let baseVersion = null;

  if (mr.status === 'merged' || mr.status === 'closed') {
    [baseVersion, sourceVersion, targetVersion] = await Promise.all([
      Version.findById(mr.baseVersionId).populate('author', 'username'),
      Version.findById(mr.sourceVersionId).populate('author', 'username'),
      Version.findById(mr.targetVersionId).populate('author', 'username'),
    ]);
  } else {
    // Re-evaluate against latest branch heads in case new commits were pushed
    const [srcBranchDoc, tgtBranchDoc] = await Promise.all([
      Branch.findOne({ documentId, name: mr.sourceBranch }),
      Branch.findOne({ documentId, name: mr.targetBranch }),
    ]);

    const srcHeadId = srcBranchDoc?.headVersionId || mr.sourceVersionId;
    const tgtHeadId = tgtBranchDoc?.headVersionId || mr.targetVersionId;

    [sourceVersion, targetVersion, baseVersion] = await Promise.all([
      Version.findById(srcHeadId).populate('author', 'username'),
      Version.findById(tgtHeadId).populate('author', 'username'),
      findCommonAncestorVersion(srcHeadId, tgtHeadId, srcBranchDoc?.baseVersionId || mr.baseVersionId),
    ]);
  }

  const mergePreview = threeWayMerge(
    baseVersion?.content || '',
    sourceVersion?.content || '',
    targetVersion?.content || '',
    { source: mr.sourceBranch, target: mr.targetBranch }
  );

  // Sync conflict indicator if still open
  if (mr.status !== 'merged' && mr.status !== 'closed') {
    if (
      mr.hasConflicts !== mergePreview.hasConflicts ||
      mr.conflictCount !== mergePreview.conflicts.length
    ) {
      mr.hasConflicts = mergePreview.hasConflicts;
      mr.conflictCount = mergePreview.conflicts.length;
      mr.sourceVersionId = sourceVersion?._id || mr.sourceVersionId;
      mr.targetVersionId = targetVersion?._id || mr.targetVersionId;
      mr.baseVersionId = baseVersion?._id || mr.baseVersionId;
      await mr.save();
    }
  }

  const diff = computeDiff(targetVersion?.content || '', sourceVersion?.content || '');

  const comments = await Comment.find({ documentId, mergeRequestId: mr._id })
    .populate('author', 'username email role')
    .sort({ createdAt: 1 })
    .lean();

  return {
    mergeRequest: mr,
    baseVersion: baseVersion
      ? { _id: baseVersion._id, versionNumber: baseVersion.versionNumber, content: baseVersion.content }
      : null,
    sourceVersion: sourceVersion
      ? { _id: sourceVersion._id, versionNumber: sourceVersion.versionNumber, content: sourceVersion.content, author: sourceVersion.author, message: sourceVersion.message }
      : null,
    targetVersion: targetVersion
      ? { _id: targetVersion._id, versionNumber: targetVersion.versionNumber, content: targetVersion.content, author: targetVersion.author, message: targetVersion.message }
      : null,
    mergePreview,
    diff,
    comments,
  };
}

/**
 * Submit review decision ('approved' | 'changes_requested' | 'commented')
 */
async function reviewMergeRequest(documentId, mrId, user, { decision, comment = '' }) {
  const doc = await Document.findById(documentId);
  if (!doc) {
    const err = new Error('Document not found');
    err.statusCode = 404;
    throw err;
  }

  const mr = await MergeRequest.findOne({ _id: mrId, documentId });
  if (!mr) {
    const err = new Error('Merge request not found');
    err.statusCode = 404;
    throw err;
  }

  if (['merged', 'closed'].includes(mr.status)) {
    const err = new Error(`Cannot review a ${mr.status} merge request`);
    err.statusCode = 409;
    throw err;
  }

  const isAssignedReviewer = mr.reviewers.some((r) => r.toString() === user._id.toString());
  const canDecide =
    hasUserAccess(doc, user, 'approver') ||
    hasUserAccess(doc, user, 'owner') ||
    isAssignedReviewer;

  if (['approved', 'changes_requested'].includes(decision) && !canDecide) {
    const err = new Error('Only approvers, document owners, or assigned reviewers can submit approval decisions');
    err.statusCode = 403;
    throw err;
  }

  mr.decisions.push({
    user: user._id,
    decision,
    comment: comment.trim(),
  });

  if (decision === 'approved') {
    mr.status = 'approved';
  } else if (decision === 'changes_requested') {
    mr.status = 'changes_requested';
  }

  await mr.save();

  if (comment && comment.trim()) {
    await Comment.create({
      documentId,
      mergeRequestId: mr._id,
      author: user._id,
      body: comment.trim(),
      commentType: decision === 'commented' ? 'review' : 'decision',
    });
  }

  await logAction(documentId, 'MR_REVIEW', user._id, {
    mergeRequestId: mr._id,
    mrNumber: mr.mrNumber,
    decision,
    comment: comment.trim(),
  });

  const populated = await MergeRequest.findById(mr._id)
    .populate('createdBy', 'username email')
    .populate('reviewers', 'username email')
    .populate('decisions.user', 'username email');

  emitToDocument(documentId, 'doc:mr-updated', { documentId, mergeRequest: populated });

  await notifyUsers({
    recipientIds: [mr.createdBy, ...mr.reviewers],
    actorId: user._id,
    documentId,
    type: 'MR_REVIEWED',
    title: `MR #${mr.mrNumber} ${decision.replace('_', ' ')}`,
    message: `${user.username} ${decision.replace('_', ' ')} MR "${mr.title}"`,
    link: `/document/${documentId}`,
  });

  return populated;
}

/**
 * Execute merge (auto 3-way merge or user-resolved content) -> creates a new target branch version
 */
async function mergeMergeRequest(documentId, mrId, userId, { resolvedContent = null, commitMessage = null } = {}) {
  const doc = await Document.findById(documentId);
  if (!doc) {
    const err = new Error('Document not found');
    err.statusCode = 404;
    throw err;
  }

  const mr = await MergeRequest.findOne({ _id: mrId, documentId });
  if (!mr) {
    const err = new Error('Merge request not found');
    err.statusCode = 404;
    throw err;
  }

  if (mr.status === 'merged') {
    const err = new Error('Merge request is already merged');
    err.statusCode = 409;
    throw err;
  }
  if (mr.status === 'closed') {
    const err = new Error('Cannot merge a closed merge request');
    err.statusCode = 409;
    throw err;
  }

  const [srcBranchDoc, tgtBranchDoc] = await Promise.all([
    Branch.findOne({ documentId, name: mr.sourceBranch }),
    Branch.findOne({ documentId, name: mr.targetBranch }),
  ]);

  if (!srcBranchDoc || !tgtBranchDoc) {
    const err = new Error('Source or target branch no longer exists');
    err.statusCode = 404;
    throw err;
  }

  const [sourceVersion, targetVersion, baseVersion] = await Promise.all([
    Version.findById(srcBranchDoc.headVersionId),
    Version.findById(tgtBranchDoc.headVersionId),
    findCommonAncestorVersion(srcBranchDoc.headVersionId, tgtBranchDoc.headVersionId, srcBranchDoc.baseVersionId),
  ]);

  let finalContent;

  if (typeof resolvedContent === 'string' && resolvedContent.length > 0) {
    if (hasConflictMarkers(resolvedContent)) {
      const err = new Error('Unresolved conflict markers (<<<<<<<, =======, >>>>>>>) detected. Resolve all conflicts before merging.');
      err.statusCode = 400;
      throw err;
    }
    finalContent = resolvedContent;
  } else {
    const mergeResult = threeWayMerge(
      baseVersion?.content || '',
      sourceVersion?.content || '',
      targetVersion?.content || '',
      { source: mr.sourceBranch, target: mr.targetBranch }
    );

    if (mergeResult.hasConflicts) {
      mr.hasConflicts = true;
      mr.conflictCount = mergeResult.conflicts.length;
      await mr.save();

      const err = new Error('Merge conflicts detected. Resolve conflicts before completing merge.');
      err.statusCode = 409;
      err.conflicts = mergeResult.conflicts;
      err.mergePreview = mergeResult;
      throw err;
    }

    finalContent = mergeResult.mergedContent;
  }

  const latestVersion = await Version.findOne({ documentId }).sort({ versionNumber: -1 }).select('versionNumber');
  const nextNumber = latestVersion ? latestVersion.versionNumber + 1 : 1;

  const finalMessage =
    (commitMessage && commitMessage.trim()) ||
    `Merge branch '${mr.sourceBranch}' into '${mr.targetBranch}' (MR #${mr.mrNumber})`;

  const mergedVersion = await Version.create({
    documentId,
    versionNumber: nextNumber,
    content: finalContent,
    author: userId,
    parentVersionId: tgtBranchDoc.headVersionId,
    branchName: tgtBranchDoc.name,
    message: finalMessage,
    mergeMetadata: {
      mergeRequestId: mr._id,
      sourceBranch: mr.sourceBranch,
      targetBranch: mr.targetBranch,
      mergedFromVersionId: srcBranchDoc.headVersionId,
      secondParentVersionId: srcBranchDoc.headVersionId,
    },
  });

  // Advance target branch HEAD
  tgtBranchDoc.headVersionId = mergedVersion._id;
  await tgtBranchDoc.save();

  // Update document version list and currentVersionId if target is default branch
  const docUpdate = { $push: { versions: mergedVersion._id } };
  if (tgtBranchDoc.isDefault || tgtBranchDoc.name === (doc.defaultBranch || 'main')) {
    docUpdate.currentVersionId = mergedVersion._id;
  }
  await Document.findByIdAndUpdate(documentId, docUpdate);

  // Mark MR as merged
  mr.status = 'merged';
  mr.hasConflicts = false;
  mr.conflictCount = 0;
  mr.mergedBy = userId;
  mr.mergedAt = new Date();
  mr.mergedVersionId = mergedVersion._id;
  mr.sourceVersionId = srcBranchDoc.headVersionId;
  mr.targetVersionId = tgtBranchDoc.headVersionId;
  mr.decisions.push({
    user: userId,
    decision: 'merged',
    comment: finalMessage,
  });
  await mr.save();

  await logAction(documentId, 'MR_MERGE', userId, {
    mergeRequestId: mr._id,
    mrNumber: mr.mrNumber,
    sourceBranch: mr.sourceBranch,
    targetBranch: mr.targetBranch,
    mergedVersionId: mergedVersion._id,
    versionNumber: mergedVersion.versionNumber,
    manualResolution: Boolean(resolvedContent),
  });

  emitToDocument(documentId, 'doc:mr-updated', { documentId, mergeRequest: mr });
  emitToDocument(documentId, 'doc:version-created', {
    documentId,
    versionId: mergedVersion._id,
    versionNumber: mergedVersion.versionNumber,
    branchName: tgtBranchDoc.name,
  });

  const { userIds } = await getDocumentStakeholders(documentId);
  await notifyUsers({
    recipientIds: [mr.createdBy, ...mr.reviewers, ...userIds],
    actorId: userId,
    documentId,
    type: 'MR_MERGED',
    title: `Merged MR #${mr.mrNumber}`,
    message: `"${mr.title}" merged into "${mr.targetBranch}" as v${mergedVersion.versionNumber}`,
    link: `/document/${documentId}`,
  });

  await mergedVersion.populate('author', 'username');
  return { mergeRequest: mr, mergedVersion };
}

/**
 * Close an open Merge Request without merging
 */
async function closeMergeRequest(documentId, mrId, userId) {
  const mr = await MergeRequest.findOne({ _id: mrId, documentId });
  if (!mr) {
    const err = new Error('Merge request not found');
    err.statusCode = 404;
    throw err;
  }
  if (mr.status === 'merged') {
    const err = new Error('Cannot close an already merged request');
    err.statusCode = 409;
    throw err;
  }
  mr.status = 'closed';
  mr.decisions.push({ user: userId, decision: 'closed', comment: 'Closed merge request' });
  await mr.save();

  await logAction(documentId, 'MR_CLOSE', userId, {
    mergeRequestId: mr._id,
    mrNumber: mr.mrNumber,
  });

  emitToDocument(documentId, 'doc:mr-updated', { documentId, mergeRequest: mr });
  return mr;
}

module.exports = {
  createMergeRequest,
  listMergeRequests,
  getMergeRequestDetail,
  reviewMergeRequest,
  mergeMergeRequest,
  closeMergeRequest,
};
