const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Document = require('../models/Document');
const { hasUserAccess } = require('../middlewares/auth');

let io = null;
// Map<documentId, Map<socketId, { userId, username, role, activeBranch, joinedAt }>>
const docPresence = new Map();

function getPresenceList(documentId) {
  const roomMap = docPresence.get(String(documentId));
  if (!roomMap) return [];
  // Deduplicate by userId so multiple tabs appear cleanly while keeping latest state
  const byUser = new Map();
  for (const entry of roomMap.values()) {
    byUser.set(entry.userId, entry);
  }
  return Array.from(byUser.values());
}

function removeSocketFromAllDocs(socket) {
  if (!socket.joinedDocs) return;
  for (const docId of socket.joinedDocs) {
    const roomMap = docPresence.get(docId);
    if (roomMap) {
      roomMap.delete(socket.id);
      if (roomMap.size === 0) {
        docPresence.delete(docId);
      }
      if (io) {
        io.to(`doc:${docId}`).emit('doc:presence', {
          documentId: docId,
          users: getPresenceList(docId),
        });
      }
    }
  }
  socket.joinedDocs.clear();
}

function initSocket(httpServer, allowedOrigins = []) {
  io = new Server(httpServer, {
    cors: {
      origin: function (origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.some((o) => origin.startsWith(o))) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    },
  });

  // Authenticate every socket connection via JWT
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id username email role');
      if (!user) {
        return next(new Error('User not found'));
      }
      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    socket.joinedDocs = new Set();
    socket.join(`user:${userId}`);

    socket.on('doc:join', async ({ documentId, activeBranch = 'main' } = {}) => {
      try {
        if (!documentId) return;
        const doc = await Document.findById(documentId);
        if (!doc || !hasUserAccess(doc, socket.user, 'viewer')) return;

        const docKey = String(documentId);
        socket.join(`doc:${docKey}`);
        socket.joinedDocs.add(docKey);

        if (!docPresence.has(docKey)) {
          docPresence.set(docKey, new Map());
        }
        docPresence.get(docKey).set(socket.id, {
          userId,
          username: socket.user.username,
          role: socket.user.role,
          activeBranch,
          joinedAt: new Date().toISOString(),
        });

        io.to(`doc:${docKey}`).emit('doc:presence', {
          documentId: docKey,
          users: getPresenceList(docKey),
        });
      } catch (err) {
        // Ignore transient presence errors
      }
    });

    socket.on('doc:branch-change', ({ documentId, activeBranch } = {}) => {
      if (!documentId) return;
      const docKey = String(documentId);
      const roomMap = docPresence.get(docKey);
      if (roomMap && roomMap.has(socket.id)) {
        const entry = roomMap.get(socket.id);
        entry.activeBranch = activeBranch || entry.activeBranch;
        roomMap.set(socket.id, entry);
        io.to(`doc:${docKey}`).emit('doc:presence', {
          documentId: docKey,
          users: getPresenceList(docKey),
        });
      }
    });

    socket.on('doc:leave', ({ documentId } = {}) => {
      if (!documentId) return;
      const docKey = String(documentId);
      socket.leave(`doc:${docKey}`);
      socket.joinedDocs.delete(docKey);
      const roomMap = docPresence.get(docKey);
      if (roomMap) {
        roomMap.delete(socket.id);
        if (roomMap.size === 0) docPresence.delete(docKey);
        io.to(`doc:${docKey}`).emit('doc:presence', {
          documentId: docKey,
          users: getPresenceList(docKey),
        });
      }
    });

    socket.on('disconnect', () => {
      removeSocketFromAllDocs(socket);
    });
  });

  return io;
}

function emitToUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
}

function emitToDocument(documentId, event, payload) {
  if (!io || !documentId) return;
  io.to(`doc:${String(documentId)}`).emit(event, payload);
}

module.exports = {
  initSocket,
  emitToUser,
  emitToDocument,
  getPresenceList,
};
