const mergeRequestService = require('../services/mergeRequestService');

exports.createMergeRequest = async (req, res, next) => {
  try {
    const { title, description, sourceBranch, targetBranch, reviewers } = req.body;
    const mr = await mergeRequestService.createMergeRequest({
      documentId: req.params.id,
      title,
      description,
      sourceBranch,
      targetBranch,
      reviewers,
      userId: req.user._id,
    });
    res.status(201).json({ mergeRequest: mr });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};

exports.listMergeRequests = async (req, res, next) => {
  try {
    const mrs = await mergeRequestService.listMergeRequests(req.params.id, req.query.status);
    res.json(mrs);
  } catch (err) {
    next(err);
  }
};

exports.getMergeRequestDetail = async (req, res, next) => {
  try {
    const detail = await mergeRequestService.getMergeRequestDetail(req.params.id, req.params.mrId);
    res.json(detail);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};

exports.reviewMergeRequest = async (req, res, next) => {
  try {
    const { decision, comment } = req.body;
    const mr = await mergeRequestService.reviewMergeRequest(req.params.id, req.params.mrId, req.user, {
      decision,
      comment,
    });
    res.json({ mergeRequest: mr });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};

exports.mergeMergeRequest = async (req, res, next) => {
  try {
    const { resolvedContent, commitMessage } = req.body || {};
    const result = await mergeRequestService.mergeMergeRequest(req.params.id, req.params.mrId, req.user._id, {
      resolvedContent,
      commitMessage,
    });
    res.json(result);
  } catch (err) {
    if (err.statusCode === 409 && err.conflicts) {
      return res.status(409).json({
        error: err.message,
        conflicts: err.conflicts,
        mergePreview: err.mergePreview,
      });
    }
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};

exports.closeMergeRequest = async (req, res, next) => {
  try {
    const mr = await mergeRequestService.closeMergeRequest(req.params.id, req.params.mrId, req.user._id);
    res.json({ mergeRequest: mr });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};
