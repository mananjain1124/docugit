const Document = require('../models/Document');
const Version = require('../models/Version');
const AuditLog = require('../models/AuditLog');
const AccessRequest = require('../models/AccessRequest');
const { createInitialVersion, createVersion } = require('../services/versionService');
const { listBranches } = require('../services/branchService');
const { logAction } = require('../services/auditService');
const { notifyUsers } = require('../services/notificationService');
const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');
const WordExtractor = require('word-extractor');

function normalizeTags(rawTags) {
  if (!rawTags) return [];
  const arr = Array.isArray(rawTags) ? rawTags : String(rawTags).split(',');
  return Array.from(
    new Set(arr.map((t) => t.trim().toLowerCase()).filter(Boolean))
  ).slice(0, 15);
}

/**
 * POST /api/documents — Create a new document with initial content
 */
exports.createDocument = async (req, res, next) => {
  try {
    const { title, content, message, visibility, tags, description } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Cannot create a document with empty content' });
    }

    const doc = await Document.create({
      title,
      description: (description || '').trim(),
      tags: normalizeTags(tags),
      visibility: visibility || 'private',
      createdBy: req.user._id,
      workflowStatus: 'Draft',
      workflowHistory: [
        {
          status: 'Draft',
          changedBy: req.user._id,
          comment: 'Document created',
        },
      ],
      accessControl: {
        owner: req.user._id,
        editors: [],
        viewers: [],
        approvers: [],
      },
    });

    const version = await createInitialVersion(
      doc._id,
      content,
      req.user._id,
      message || 'Initial version'
    );

    res.status(201).json({
      document: doc,
      version,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/upload — Upload file as a new document
 * Supports: .txt, .pdf, .md, .doc, .docx
 */
exports.uploadDocument = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    let content = '';
    const ext = req.file.originalname.split('.').pop().toLowerCase();

    if (ext === 'txt' || ext === 'md') {
      content = req.file.buffer.toString('utf-8');
    } else if (ext === 'pdf') {
      let parser = null;
      try {
        parser = new PDFParse({ data: req.file.buffer });
        const pdfData = await parser.getText();
        content = (pdfData.text || '').trim();
      } catch (pdfErr) {
        console.error('PDF parse error:', pdfErr.message);
        return res.status(400).json({ error: 'Failed to parse PDF. It may be corrupted or password-protected.' });
      } finally {
        if (parser) {
          await parser.destroy().catch(() => {});
        }
      }
    } else if (ext === 'docx') {
      // .docx — Preserve headings, lists, emphasis, and paragraph structure as clean Markdown
      try {
        const mdResult = await mammoth.convertToMarkdown({ buffer: req.file.buffer });
        content = (mdResult.value || '').trim();
        if (!content) {
          const rawResult = await mammoth.extractRawText({ buffer: req.file.buffer });
          content = (rawResult.value || '').trim();
        }
      } catch (docxErr) {
        console.error('DOCX parse error:', docxErr.message);
        return res.status(400).json({ error: 'Failed to parse .docx file. It may be corrupted.' });
      }
    } else if (ext === 'doc') {
      // .doc — Legacy Word format (binary, Word 97-2003)
      try {
        const extractor = new WordExtractor();
        const doc = await extractor.extract(req.file.buffer);
        content = doc.getBody();
      } catch (docErr) {
        console.error('DOC parse error:', docErr.message);
        return res.status(400).json({ error: 'Failed to parse .doc file. It may be corrupted.' });
      }
    } else {
      return res.status(400).json({ error: `Unsupported file type: .${ext}` });
    }

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Uploaded file is empty or unreadable' });
    }

    const maxSize = parseInt(process.env.MAX_FILE_SIZE) || 10485760;
    if (content.length > maxSize) {
      return res.status(400).json({ error: `Content exceeds ${Math.round(maxSize / 1048576)}MB limit` });
    }

    const title = req.body.title || req.file.originalname.replace(/\.[^/.]+$/, '');
    const message = req.body.message || `Uploaded ${req.file.originalname}`;

    const doc = await Document.create({
      title,
      description: (req.body.description || '').trim(),
      tags: normalizeTags(req.body.tags),
      visibility: req.body.visibility === 'public' ? 'public' : 'private',
      createdBy: req.user._id,
      fileType: ext === 'pdf' ? 'pdf' : 'text',
      workflowStatus: 'Draft',
      workflowHistory: [
        {
          status: 'Draft',
          changedBy: req.user._id,
          comment: `Uploaded ${req.file.originalname}`,
        },
      ],
      accessControl: {
        owner: req.user._id,
        editors: [],
        viewers: [],
        approvers: [],
      },
    });

    const version = await createInitialVersion(doc._id, content, req.user._id, message);

    res.status(201).json({ document: doc, version });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/my — List user's owned and shared documents (with optional search/tag/status/role filters)
 */
exports.listMyDocuments = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { search, status, tag, role } = req.query;

    let roleCondition;
    if (role === 'owner') {
      roleCondition = { $or: [{ createdBy: userId }, { 'accessControl.owner': userId }] };
    } else if (role === 'editor') {
      roleCondition = { 'accessControl.editors': userId };
    } else if (role === 'approver') {
      roleCondition = { 'accessControl.approvers': userId };
    } else if (role === 'viewer') {
      roleCondition = { 'accessControl.viewers': userId };
    } else {
      roleCondition = {
        $or: [
          { createdBy: userId },
          { 'accessControl.owner': userId },
          { 'accessControl.editors': userId },
          { 'accessControl.viewers': userId },
          { 'accessControl.approvers': userId },
        ],
      };
    }

    const andConditions = [roleCondition];
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      andConditions.push({ $or: [{ title: regex }, { description: regex }, { tags: regex }] });
    }
    if (status && status !== 'all') {
      andConditions.push({ workflowStatus: status });
    }
    if (tag && tag !== 'all') {
      andConditions.push({ tags: tag.trim().toLowerCase() });
    }

    const filter = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

    const documents = await Document.find(filter)
      .populate('createdBy', 'username')
      .populate('accessControl.owner', 'username')
      .populate('currentVersionId', 'versionNumber message author isApproved createdAt')
      .populate('versions', 'author')
      .sort({ updatedAt: -1 })
      .lean();

    const formattedDocs = documents.map(doc => {
      const uniqueAuthors = new Set();
      if (doc.versions) {
        doc.versions.forEach(v => {
          if (v.author) uniqueAuthors.add(v.author.toString());
        });
      }

      return {
        id: doc._id,
        _id: doc._id,
        title: doc.title,
        description: doc.description || '',
        tags: doc.tags || [],
        visibility: doc.visibility,
        workflowStatus: doc.workflowStatus || 'Draft',
        publishedVersionId: doc.publishedVersionId || null,
        owner: doc.accessControl?.owner?.username || doc.createdBy?.username || 'Unknown',
        updatedAt: doc.updatedAt,
        accessStats: {
          editors: doc.accessControl?.editors?.length || 0,
          viewers: doc.accessControl?.viewers?.length || 0,
          approvers: doc.accessControl?.approvers?.length || 0,
        },
        contributorsCount: uniqueAuthors.size,
        currentVersionId: doc.currentVersionId,
        createdBy: doc.createdBy,
        versions: doc.versions
      };
    });

    res.json(formattedDocs);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/public — List public documents (with optional search/tag/status filters)
 */
exports.listPublicDocuments = async (req, res, next) => {
  try {
    const { search, status, tag } = req.query;
    const filter = { visibility: 'public' };
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { tags: regex }];
    }
    if (status && status !== 'all') {
      filter.workflowStatus = status;
    }
    if (tag && tag !== 'all') {
      filter.tags = tag.trim().toLowerCase();
    }

    const documents = await Document.find(filter)
      .populate('createdBy', 'username')
      .populate('accessControl.owner', 'username')
      .populate('currentVersionId', 'versionNumber message author isApproved createdAt')
      .populate('versions', 'author')
      .sort({ updatedAt: -1 })
      .lean();

    const formattedDocs = documents.map(doc => {
      const uniqueAuthors = new Set();
      if (doc.versions) {
        doc.versions.forEach(v => {
          if (v.author) uniqueAuthors.add(v.author.toString());
        });
      }

      return {
        id: doc._id,
        _id: doc._id,
        title: doc.title,
        description: doc.description || '',
        tags: doc.tags || [],
        workflowStatus: doc.workflowStatus || 'Draft',
        owner: doc.accessControl?.owner?.username || doc.createdBy?.username || 'Unknown',
        updatedAt: doc.updatedAt,
        visibility: 'public',
        accessStats: {
          editors: doc.accessControl?.editors?.length || 0,
          viewers: doc.accessControl?.viewers?.length || 0,
          approvers: doc.accessControl?.approvers?.length || 0,
        },
        contributorsCount: uniqueAuthors.size,
        currentVersionId: doc.currentVersionId,
        createdBy: doc.createdBy,
        versions: doc.versions
      };
    });

    res.json(formattedDocs);
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/documents/:id — Update document metadata (tags, description, visibility, title)
 */
exports.updateDocumentMetadata = async (req, res, next) => {
  try {
    const { title, description, tags, visibility } = req.body;
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    if (typeof title === 'string' && title.trim()) doc.title = title.trim();
    if (typeof description === 'string') doc.description = description.trim();
    if (tags !== undefined) doc.tags = normalizeTags(tags);
    if (visibility === 'public' || visibility === 'private') doc.visibility = visibility;

    await doc.save();
    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/:id/insights — Expose document collaboration signals
 */
exports.getDocumentInsights = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id).populate('versions', 'author').lean();
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    
    // Basic access check: public docs or user has role
    const userId = req.user._id.toString();
    const isPublic = doc.visibility === 'public';
    const hasRole = 
      doc.createdBy?.toString() === userId ||
      doc.accessControl?.owner?.toString() === userId ||
      doc.accessControl?.editors?.some(id => id.toString() === userId) ||
      doc.accessControl?.viewers?.some(id => id.toString() === userId) ||
      doc.accessControl?.approvers?.some(id => id.toString() === userId);
      
    if (!isPublic && !hasRole) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const uniqueAuthors = new Set();
    if (doc.versions) {
      doc.versions.forEach(v => {
        if (v.author) uniqueAuthors.add(v.author.toString());
      });
    }

    res.json({
      owner: 1,
      editors: doc.accessControl?.editors?.length || 0,
      viewers: doc.accessControl?.viewers?.length || 0,
      approvers: doc.accessControl?.approvers?.length || 0,
      contributors: uniqueAuthors.size
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/:id — Get document with current version
 */
exports.getDocument = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id)
      .populate('createdBy', 'username email')
      .populate('accessControl.owner', 'username email')
      .populate('accessControl.editors', 'username email')
      .populate('accessControl.viewers', 'username email')
      .populate('accessControl.approvers', 'username email')
      .populate('workflowHistory.changedBy', 'username email')
      .populate('publishedVersionId', 'versionNumber message createdAt');

    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const currentVersion = doc.currentVersionId
      ? await Version.findById(doc.currentVersionId).populate('author', 'username')
      : null;

    const branches = await listBranches(doc._id);

    res.json({ document: doc, currentVersion, branches });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/:id/version — Create new version
 */
exports.createNewVersion = async (req, res, next) => {
  try {
    const { content, message, branch } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Content cannot be empty' });
    }

    const version = await createVersion(req.params.id, content, req.user._id, message, branch);
    await version.populate('author', 'username');

    res.status(201).json({ version });
  } catch (err) {
    if (err.statusCode === 409 || err.statusCode === 404) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
};

/**
 * GET /api/documents/:id/versions — List version history (paginated, optional branch filter)
 */
exports.getVersions = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const skip = (page - 1) * limit;

    const filter = { documentId: req.params.id };
    if (req.query.branch) {
      filter.branchName = req.query.branch.trim().toLowerCase();
    }

    const [versions, total] = await Promise.all([
      Version.find(filter)
        .populate('author', 'username')
        .sort({ versionNumber: -1 })
        .skip(skip)
        .limit(limit)
        .select('-content')
        .lean(),
      Version.countDocuments(filter),
    ]);

    res.json({
      versions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/:id/access — Update document access control
 */
exports.updateAccess = async (req, res, next) => {
  try {
    const { editors, viewers, approvers } = req.body;
    const doc = await Document.findById(req.params.id);

    if (!doc) return res.status(404).json({ error: 'Document not found' });

    if (editors) doc.accessControl.editors = editors;
    if (viewers) doc.accessControl.viewers = viewers;
    if (approvers) doc.accessControl.approvers = approvers;

    await doc.save();

    await logAction(doc._id, 'ACCESS_CHANGE', req.user._id, { editors, viewers, approvers });

    const assignedUsers = [...(editors || []), ...(viewers || []), ...(approvers || [])];
    if (assignedUsers.length > 0) {
      await notifyUsers({
        recipientIds: assignedUsers,
        actorId: req.user._id,
        documentId: doc._id,
        type: 'ACCESS_APPROVED',
        title: `Collaborator access updated`,
        message: `Your role was updated on "${doc.title}"`,
        link: `/document/${doc._id}`,
      });
    }

    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/:id/audit — Get audit log for document
 */
exports.getAuditLog = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AuditLog.find({ documentId: req.params.id })
        .populate('performedBy', 'username')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments({ documentId: req.params.id }),
    ]);

    res.json({
      logs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/:id/request-access — User requests edit/viewer access
 */
exports.requestAccess = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role = 'editor' } = req.body;
    
    const doc = await Document.findById(id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    
    const existing = await AccessRequest.findOne({ documentId: id, userId: req.user._id, status: 'pending' });
    if (existing) {
      return res.status(400).json({ error: 'Access request already pending' });
    }
    
    const reqAcc = await AccessRequest.create({
      documentId: id,
      userId: req.user._id,
      requestedRole: role
    });

    await notifyUsers({
      recipientIds: [doc.accessControl.owner],
      actorId: req.user._id,
      documentId: doc._id,
      type: 'ACCESS_REQUEST',
      title: `Access Request for "${doc.title}"`,
      message: `${req.user.username} requested ${role} access`,
      link: `/document/${doc._id}`,
    });
    
    res.status(201).json({ message: 'Request sent successfully', request: reqAcc });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/documents/access-requests/pending — Owner fetches requests for their owned documents
 */
exports.getPendingRequestsForOwner = async (req, res, next) => {
  try {
    const userDocs = await Document.find({ 'accessControl.owner': req.user._id }).select('_id');
    const docIds = userDocs.map(d => d._id);
    
    const requests = await AccessRequest.find({
      documentId: { $in: docIds },
      status: 'pending'
    })
    .populate('userId', 'username email')
    .populate('documentId', 'title')
    .sort({ createdAt: -1 });
    
    res.json(requests);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/access-requests/:requestId/approve — Owner approves requests
 */
exports.approveAccessRequest = async (req, res, next) => {
  try {
    const { requestId } = req.params;
    const accessReq = await AccessRequest.findById(requestId).populate('documentId');
    
    if (!accessReq) return res.status(404).json({ error: 'Request not found' });
    
    const doc = accessReq.documentId;
    if (doc.accessControl.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only owner can approve requests' });
    }
    
    accessReq.status = 'approved';
    await accessReq.save();
    
    const roleKey = accessReq.requestedRole + 's';
    if (!doc.accessControl[roleKey].includes(accessReq.userId)) {
      doc.accessControl[roleKey].push(accessReq.userId);
      await doc.save();
      await logAction(doc._id, 'ACCESS_CHANGE', req.user._id, { [roleKey]: doc.accessControl[roleKey] });
    }

    await notifyUsers({
      recipientIds: [accessReq.userId],
      actorId: req.user._id,
      documentId: doc._id,
      type: 'ACCESS_APPROVED',
      title: `Access Approved`,
      message: `Your ${accessReq.requestedRole} request for "${doc.title}" was approved`,
      link: `/document/${doc._id}`,
    });
    
    res.json({ message: 'Request approved successfully', document: doc });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/documents/access-requests/:requestId/reject — Owner rejects requests
 */
exports.rejectAccessRequest = async (req, res, next) => {
  try {
    const { requestId } = req.params;
    const accessReq = await AccessRequest.findById(requestId).populate('documentId');
    if (!accessReq) return res.status(404).json({ error: 'Request not found' });
    
    if (accessReq.documentId.accessControl.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only owner can reject requests' });
    }
    
    accessReq.status = 'rejected';
    await accessReq.save();

    await notifyUsers({
      recipientIds: [accessReq.userId],
      actorId: req.user._id,
      documentId: accessReq.documentId._id,
      type: 'ACCESS_REJECTED',
      title: `Access Request Declined`,
      message: `Your ${accessReq.requestedRole} request for "${accessReq.documentId.title}" was rejected`,
      link: `/document/${accessReq.documentId._id}`,
    });
    
    res.json({ message: 'Request rejected' });
  } catch (err) {
    next(err);
  }
};

