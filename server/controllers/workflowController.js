const workflowService = require('../services/workflowService');
const Document = require('../models/Document');

exports.getWorkflow = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id)
      .select('workflowStatus workflowHistory publishedVersionId publishedAt currentVersionId accessControl createdBy visibility')
      .populate('workflowHistory.changedBy', 'username email')
      .populate('publishedVersionId', 'versionNumber message createdAt');

    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const currentStatus = doc.workflowStatus || 'Draft';
    const allowedNextStates = workflowService.getAllowedNextStates(currentStatus, doc, req.user);

    res.json({
      workflowStatus: currentStatus,
      workflowHistory: doc.workflowHistory || [],
      publishedVersionId: doc.publishedVersionId,
      publishedAt: doc.publishedAt,
      allowedNextStates,
      allStates: workflowService.WORKFLOW_STATES,
    });
  } catch (err) {
    next(err);
  }
};

exports.transitionWorkflow = async (req, res, next) => {
  try {
    const { targetStatus, comment, versionId } = req.body;
    const updatedDoc = await workflowService.transitionWorkflow(req.params.id, req.user, {
      targetStatus,
      comment,
      versionId,
    });
    const allowedNextStates = workflowService.getAllowedNextStates(updatedDoc.workflowStatus, updatedDoc, req.user);
    res.json({
      workflowStatus: updatedDoc.workflowStatus,
      workflowHistory: updatedDoc.workflowHistory,
      publishedVersionId: updatedDoc.publishedVersionId,
      publishedAt: updatedDoc.publishedAt,
      allowedNextStates,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};
