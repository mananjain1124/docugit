const Notification = require('../models/Notification');
const Document = require('../models/Document');
const { emitToUser } = require('./socketService');

/**
 * Resolve all stakeholder user IDs on a document (owner, editors, approvers, viewers)
 */
async function getDocumentStakeholders(documentId) {
  const doc = await Document.findById(documentId).select('createdBy accessControl title');
  if (!doc) return { doc: null, userIds: [] };

  const ids = new Set();
  if (doc.createdBy) ids.add(doc.createdBy.toString());
  if (doc.accessControl?.owner) ids.add(doc.accessControl.owner.toString());
  for (const field of ['editors', 'approvers', 'viewers']) {
    for (const uid of doc.accessControl?.[field] || []) {
      ids.add(uid.toString());
    }
  }
  return { doc, userIds: Array.from(ids) };
}

/**
 * Persist and broadcast real-time notifications to one or more recipients
 */
async function notifyUsers({ recipientIds = [], actorId = null, documentId = null, type, title, message, link = '' }) {
  try {
    const actorStr = actorId ? actorId.toString() : null;
    const uniqueRecipients = Array.from(
      new Set(recipientIds.filter(Boolean).map((id) => id.toString()))
    ).filter((id) => id !== actorStr);

    if (uniqueRecipients.length === 0) return [];

    const docs = uniqueRecipients.map((recipient) => ({
      recipient,
      actor: actorId || null,
      documentId: documentId || null,
      type,
      title,
      message,
      link,
    }));

    const created = await Notification.insertMany(docs);
    const populated = await Notification.find({ _id: { $in: created.map((n) => n._id) } })
      .populate('actor', 'username email')
      .populate('documentId', 'title')
      .lean();

    for (const notif of populated) {
      emitToUser(notif.recipient, 'notification:new', notif);
    }

    return populated;
  } catch (err) {
    // Notifications must never break primary API workflows
    console.error('Notification error:', err.message);
    return [];
  }
}

module.exports = {
  getDocumentStakeholders,
  notifyUsers,
};
