const Comment = require('../models/Comment');
const Document = require('../models/Document');
const { logAction } = require('../services/auditService');
const { getDocumentStakeholders, notifyUsers } = require('../services/notificationService');
const { emitToDocument } = require('../services/socketService');

exports.listComments = async (req, res, next) => {
  try {
    const filter = { documentId: req.params.id };
    if (req.query.mergeRequestId) {
      filter.mergeRequestId = req.query.mergeRequestId;
    } else if (req.query.scope === 'document') {
      filter.mergeRequestId = null;
    }

    const comments = await Comment.find(filter)
      .populate('author', 'username email role')
      .populate('versionId', 'versionNumber branchName')
      .sort({ createdAt: 1 })
      .lean();

    res.json(comments);
  } catch (err) {
    next(err);
  }
};

exports.createComment = async (req, res, next) => {
  try {
    const { body, mergeRequestId = null, versionId = null, lineNumber = null, commentType = 'general' } = req.body;
    if (!body || !body.trim()) {
      return res.status(400).json({ error: 'Comment body is required' });
    }

    const comment = await Comment.create({
      documentId: req.params.id,
      mergeRequestId: mergeRequestId || null,
      versionId: versionId || null,
      author: req.user._id,
      body: body.trim(),
      lineNumber: lineNumber ? Number(lineNumber) : null,
      commentType,
    });

    await comment.populate([
      { path: 'author', select: 'username email role' },
      { path: 'versionId', select: 'versionNumber branchName' },
    ]);

    await logAction(req.params.id, 'COMMENT_CREATE', req.user._id, {
      commentId: comment._id,
      mergeRequestId: mergeRequestId || null,
      lineNumber,
    });

    emitToDocument(req.params.id, 'doc:comment-added', {
      documentId: req.params.id,
      comment,
    });

    const { doc, userIds } = await getDocumentStakeholders(req.params.id);
    if (doc) {
      await notifyUsers({
        recipientIds: userIds,
        actorId: req.user._id,
        documentId: req.params.id,
        type: 'COMMENT_ADDED',
        title: `New comment on "${doc.title}"`,
        message: `${req.user.username}: "${comment.body.slice(0, 80)}"`,
        link: `/document/${req.params.id}`,
      });
    }

    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
};

exports.toggleResolveComment = async (req, res, next) => {
  try {
    const comment = await Comment.findOne({ _id: req.params.commentId, documentId: req.params.id });
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    const doc = await Document.findById(req.params.id);
    const isOwner = doc.accessControl.owner.toString() === req.user._id.toString();
    const isAuthor = comment.author.toString() === req.user._id.toString();

    if (!isOwner && !isAuthor && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only comment author or document owner can resolve comments' });
    }

    comment.resolved = !comment.resolved;
    await comment.save();
    await comment.populate('author', 'username email role');

    emitToDocument(req.params.id, 'doc:comment-updated', {
      documentId: req.params.id,
      comment,
    });

    res.json({ comment });
  } catch (err) {
    next(err);
  }
};
