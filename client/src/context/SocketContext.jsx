import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

const SocketContext = createContext(null);

function resolveSocketUrl() {
  const apiUrl = import.meta.env.VITE_API_URL;
  if (apiUrl && apiUrl.startsWith('http')) {
    return apiUrl.replace(/\/api\/?$/, '');
  }
  return window.location.origin;
}

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [presenceByDoc, setPresenceByDoc] = useState({});

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  }, [user]);

  const markAsRead = useCallback(async (id) => {
    try {
      await api.post(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all notifications read:', err);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('officegit_token');
    if (!user || !token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      return;
    }

    fetchNotifications();

    const socket = io(resolveSocketUrl(), {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev.filter((n) => n._id !== notif._id)].slice(0, 50));
      setUnreadCount((c) => c + 1);
      toast(notif.title ? `${notif.title}: ${notif.message}` : notif.message, {
        icon: '🔔',
        duration: 4000,
      });
    });

    socket.on('doc:presence', ({ documentId, users }) => {
      setPresenceByDoc((prev) => ({
        ...prev,
        [documentId]: users || [],
      }));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [user, fetchNotifications]);

  const joinDocumentRoom = useCallback((documentId, activeBranch = 'main') => {
    if (socketRef.current && documentId) {
      socketRef.current.emit('doc:join', { documentId, activeBranch });
    }
  }, []);

  const leaveDocumentRoom = useCallback((documentId) => {
    if (socketRef.current && documentId) {
      socketRef.current.emit('doc:leave', { documentId });
    }
  }, []);

  const updateBranchPresence = useCallback((documentId, activeBranch) => {
    if (socketRef.current && documentId) {
      socketRef.current.emit('doc:branch-change', { documentId, activeBranch });
    }
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        connected,
        notifications,
        unreadCount,
        presenceByDoc,
        fetchNotifications,
        markAsRead,
        markAllAsRead,
        joinDocumentRoom,
        leaveDocumentRoom,
        updateBranchPresence,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
}
