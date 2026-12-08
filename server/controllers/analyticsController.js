const Document = require('../models/Document');
const Version = require('../models/Version');
const Branch = require('../models/Branch');
const MergeRequest = require('../models/MergeRequest');
const AuditLog = require('../models/AuditLog');
const Comment = require('../models/Comment');

/**
 * GET /api/documents/analytics — Compute workspace analytics across user's accessible documents
 */
exports.getWorkspaceAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const userIdStr = userId.toString();

    const docs = await Document.find({
      $or: [
        { createdBy: userId },
        { 'accessControl.owner': userId },
        { 'accessControl.editors': userId },
        { 'accessControl.viewers': userId },
        { 'accessControl.approvers': userId },
      ],
    })
      .select('title createdBy accessControl workflowStatus tags versions updatedAt createdAt')
      .lean();

    const docIds = docs.map((d) => d._id);

    const [totalBranches, mrStats, totalComments, recentActivity, recentAudit7Days] = await Promise.all([
      Branch.countDocuments({ documentId: { $in: docIds } }),
      MergeRequest.aggregate([
        { $match: { documentId: { $in: docIds } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Comment.countDocuments({ documentId: { $in: docIds } }),
      AuditLog.find({ documentId: { $in: docIds } })
        .populate('performedBy', 'username')
        .populate('documentId', 'title')
        .sort({ createdAt: -1 })
        .limit(12)
        .lean(),
      AuditLog.find({
        documentId: { $in: docIds },
        createdAt: { $gte: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) },
      })
        .select('createdAt action')
        .lean(),
    ]);

    const workflowBreakdown = {
      Draft: 0,
      Submitted: 0,
      'Under Review': 0,
      Approved: 0,
      Rejected: 0,
      'Revision Required': 0,
      Published: 0,
    };

    const roleBreakdown = { owner: 0, editor: 0, approver: 0, viewer: 0 };
    const tagCounts = {};
    let totalVersions = 0;

    for (const d of docs) {
      const wf = d.workflowStatus || 'Draft';
      workflowBreakdown[wf] = (workflowBreakdown[wf] || 0) + 1;
      totalVersions += d.versions?.length || 0;

      const isOwner =
        d.accessControl?.owner?.toString() === userIdStr ||
        d.createdBy?.toString() === userIdStr;
      if (isOwner) roleBreakdown.owner++;
      if (d.accessControl?.editors?.some((id) => id.toString() === userIdStr)) roleBreakdown.editor++;
      if (d.accessControl?.approvers?.some((id) => id.toString() === userIdStr)) roleBreakdown.approver++;
      if (d.accessControl?.viewers?.some((id) => id.toString() === userIdStr)) roleBreakdown.viewer++;

      for (const tag of d.tags || []) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }

    const mrMap = { open: 0, approved: 0, changes_requested: 0, merged: 0, closed: 0 };
    for (const row of mrStats) {
      mrMap[row._id] = row.count;
    }

    // Build 7-day activity buckets
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date();
      dt.setHours(0, 0, 0, 0);
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString('en-US', { weekday: 'short' });
      days.push({ date: key, label, count: 0 });
    }
    const dayIndex = new Map(days.map((d, idx) => [d.date, idx]));
    for (const entry of recentAudit7Days) {
      const key = new Date(entry.createdAt).toISOString().slice(0, 10);
      if (dayIndex.has(key)) {
        days[dayIndex.get(key)].count++;
      }
    }

    const topTags = Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag, count]) => ({ tag, count }));

    res.json({
      summary: {
        totalDocuments: docs.length,
        ownedCount: roleBreakdown.owner,
        totalVersions,
        totalBranches,
        openMergeRequests: mrMap.open + mrMap.approved + mrMap.changes_requested,
        mergedMergeRequests: mrMap.merged,
        totalComments,
        publishedCount: workflowBreakdown.Published,
      },
      workflowBreakdown,
      roleBreakdown,
      mergeRequestsBreakdown: mrMap,
      topTags,
      activityByDay: days,
      recentActivity,
    });
  } catch (err) {
    next(err);
  }
};
