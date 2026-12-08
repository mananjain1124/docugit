import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, X, ShieldAlert, CheckCheck, Sparkles } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import { accessControlService } from '../services';
import { useClickOutside } from '../hooks/useClickOutside';
import { formatShortTime } from '../utils/format';
import toast from 'react-hot-toast';

export default function NotificationsMenu() {
  const navigate = useNavigate();
  const { notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead } = useSocket();
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState('activity');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const menuRef = useRef(null);

  useClickOutside(menuRef, () => setIsOpen(false));

  const fetchRequests = async () => {
    try {
      const data = await accessControlService.getPendingRequests();
      setRequests(Array.isArray(data) ? data : []);
    } catch {
      // Non-owners may still return [] cleanly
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

  const handleAction = async (requestId, action) => {
    setLoading(true);
    try {
      if (action === 'approve') {
        await accessControlService.approveRequest(requestId);
        toast.success('Access request approved');
      } else {
        await accessControlService.rejectRequest(requestId);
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

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-xl border transition-colors ${
          isOpen
            ? 'bg-[#E9E5FF] border-[#A69AEF] text-[#36364A]'
            : 'bg-white border-[#E3E3EA] text-[#9292A5] hover:text-[#36364A] hover:bg-[#F0F0F5]'
        }`}
        title="Notifications"
        aria-label="Open notifications"
      >
        <Bell className="h-4.5 w-4.5" />
        {totalBadge > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-[#403F5E] text-white text-[10px] font-bold border-2 border-white">
            {totalBadge > 9 ? '9+' : totalBadge}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 max-w-[92vw] bg-white border border-[#E3E3EA] rounded-2xl shadow-modal z-50 animate-fade-in overflow-hidden">
          <div className="p-3 border-b border-[#E3E3EA] bg-[#F0F0F5]/60 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-white border border-[#E3E3EA] p-0.5 rounded-xl">
              <button
                type="button"
                onClick={() => setTab('activity')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 ${
                  tab === 'activity' ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5] hover:text-[#36364A]'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                Activity ({unreadCount})
              </button>
              <button
                type="button"
                onClick={() => setTab('requests')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 ${
                  tab === 'requests' ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5] hover:text-[#36364A]'
                }`}
              >
                <ShieldAlert className="h-3 w-3" />
                Requests ({requests.length})
              </button>
            </div>

            {tab === 'activity' && unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-[11px] font-semibold text-[#403F5E] hover:underline flex items-center gap-1"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {tab === 'activity' ? (
              notifications.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#9292A5]">
                  No activity notifications yet.
                </div>
              ) : (
                <div className="divide-y divide-[#E3E3EA]">
                  {notifications.map((n) => (
                    <button
                      type="button"
                      key={n._id}
                      onClick={() => {
                        if (!n.read) markAsRead(n._id);
                        if (n.link) {
                          setIsOpen(false);
                          navigate(n.link);
                        }
                      }}
                      className={`w-full text-left p-3.5 transition-colors block ${
                        n.read ? 'bg-white hover:bg-[#F0F0F5]/60' : 'bg-[#E9E5FF]/40 hover:bg-[#E9E5FF]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-[#36364A]">{n.title}</p>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-[#A69AEF] mt-1 flex-shrink-0" />}
                      </div>
                      <p className="text-xs text-[#9292A5] mt-0.5">{n.message}</p>
                      <p className="text-[10px] text-[#9292A5] mt-1">{formatShortTime(n.createdAt)}</p>
                    </button>
                  ))}
                </div>
              )
            ) : requests.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#9292A5]">
                No pending access requests.
              </div>
            ) : (
              <div className="divide-y divide-[#E3E3EA]">
                {requests.map((req) => (
                  <div key={req._id} className="p-4">
                    <p className="text-xs text-[#36364A] leading-relaxed">
                      <span className="font-semibold">{req.userId?.username}</span> requested{' '}
                      <span className="font-semibold text-[#403F5E]">{req.requestedRole}</span> access to{' '}
                      <span className="font-semibold">{req.documentId?.title}</span>
                    </p>
                    <div className="flex items-center gap-2 mt-3">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleAction(req._id, 'approve')}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#403F5E] hover:bg-[#36354F] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleAction(req._id, 'reject')}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-[#E3E3EA] hover:bg-red-50 hover:text-red-600 text-[#36364A] text-xs font-semibold rounded-lg disabled:opacity-50"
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
