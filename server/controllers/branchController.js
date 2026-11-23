const branchService = require('../services/branchService');

/**
 * GET /api/documents/:id/branches — List all branches for document
 */
exports.listBranches = async (req, res, next) => {
  try {
    const branches = await branchService.listBranches(req.params.id);
    res.json(branches);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/:id/branches — Create a new branch
 */
exports.createBranch = async (req, res, next) => {
  try {
    const { name, fromVersionId } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Branch name is required' });
    }

    const branch = await branchService.createBranch(
      req.params.id,
      name,
      fromVersionId,
      req.user._id
    );

    res.status(201).json({ branch });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};

/**
 * GET /api/documents/:id/branches/:branchName — Get branch details with HEAD version
 */
exports.getBranch = async (req, res, next) => {
  try {
    const branch = await branchService.getBranch(req.params.id, req.params.branchName);
    res.json({ branch });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};

/**
 * DELETE /api/documents/:id/branches/:branchName — Delete a branch
 */
exports.deleteBranch = async (req, res, next) => {
  try {
    const result = await branchService.deleteBranch(
      req.params.id,
      req.params.branchName,
      req.user._id,
      req.user.role === 'admin'
    );
    res.json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};
