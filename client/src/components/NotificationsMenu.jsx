import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, X, ShieldAlert, CheckCheck, Sparkles } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function NotificationsMenu() {
  const navigate = useNavigate();
  const { notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead } = useSocket();
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState('activity'); // 'activity' | 'requests'
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef(null);

  const fetchRequests = async () => {
    try {
      const res = await api.get('/documents/access-requests/pending');
      setRequests(res.data || []);
    } catch (err) {
      console.error('Failed to fetch requests', err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchRequests();
      fetchNotifications();
    }
  }, [isOpen, fetchNotifications]);

  useEffect(() => {
    fetchRequests();
    const interval = setInterval(fetchRequests, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAction = async (requestId, action) => {
    setLoading(true);
    try {
      if (action === 'approve') {
        await api.post(`/documents/access-requests/${requestId}/approve`);
        toast.success('Access request approved');
      } else {
        await api.post(`/documents/access-requests/${requestId}/reject`);
        toast.success('Access request rejected');
      }
      setRequests((prev) => prev.filter((r) => r._id !== requestId));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Action failed');
    } finally {
      setLoading(false);
    }
  };

  const totalBadge = unreadCount + requests.length;

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-lg transition-all ${
          isOpen ? 'bg-gray-100 text-brand-600' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
        }`}
        title="Notifications"
      >
        <Bell className="h-5 w-5" />
        {totalBadge > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-brand-600 text-white text-[10px] font-bold border-2 border-white">
            {totalBadge > 9 ? '9+' : totalBadge}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 bg-white border border-gray-200 rounded-2xl shadow-modal z-50 animate-fade-in overflow-hidden">
          <div className="p-3 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-gray-200/70 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setTab('activity')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 ${
                  tab === 'activity' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Sparkles className="h-3 w-3 text-brand-600" />
                Activity ({unreadCount})
              </button>
              <button
                type="button"
                onClick={() => setTab('requests')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1 ${
                  tab === 'requests' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <ShieldAlert className="h-3 w-3 text-amber-600" />
                Requests ({requests.length})
              </button>
            </div>

            {tab === 'activity' && unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-[11px] font-medium text-brand-600 hover:text-brand-800 flex items-center gap-1"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[340px] overflow-y-auto">
            {tab === 'activity' ? (
              notifications.length === 0 ? (
                <div className="p-6 text-center text-sm text-gray-400">
                  No recent activity notifications.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {notifications.map((n) => (
                    <div
                      key={n._id}
                      onClick={() => {
                        if (!n.read) markAsRead(n._id);
                        if (n.link) {
                          setIsOpen(false);
                          navigate(n.link);
                        }
                      }}
                      className={`p-3.5 cursor-pointer transition-colors ${
                        n.read ? 'bg-white hover:bg-gray-50' : 'bg-brand-50/40 hover:bg-brand-50/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-gray-900">{n.title}</p>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-brand-600 mt-1 flex-shrink-0" />}
                      </div>
                      <p className="text-xs text-gray-600 mt-0.5">{n.message}</p>
                      <p className="text-[10px] text-gray-400 mt-1">{formatTime(n.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )
            ) : requests.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-400">
                You have no pending access requests.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {requests.map((req) => (
                  <div key={req._id} className="p-4 hover:bg-gray-50 transition-colors">
                    <p className="text-sm text-gray-800">
                      <span className="font-semibold text-gray-900">{req.userId?.username}</span> requested{' '}
                      <span className="font-medium text-brand-600">{req.requestedRole}</span> access to{' '}
                      <span className="font-semibold">{req.documentId?.title}</span>
                    </p>
                    <div className="flex items-center gap-2 mt-3">
                      <button
                        disabled={loading}
                        onClick={() => handleAction(req._id, 'approve')}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg transition-all active:scale-[0.98] disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        disabled={loading}
                        onClick={() => handleAction(req._id, 'reject')}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-gray-600 text-xs font-semibold rounded-lg transition-all active:scale-[0.98] disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
