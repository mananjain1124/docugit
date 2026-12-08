import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Send, CheckCircle2, RotateCcw, Hash } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';

export default function CommentsPanel({ documentId, displayedVersion }) {
  const { socket } = useSocket();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState('');
  const [lineNumber, setLineNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchComments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/documents/${documentId}/comments?scope=document`);
      setComments(res.data || []);
    } catch (err) {
      toast.error('Failed to load comments');
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  // Listen for live Socket.IO comment additions/updates
  useEffect(() => {
    if (!socket) return;
    const onAdded = ({ documentId: dId, comment }) => {
      if (dId === documentId && !comment.mergeRequestId) {
        setComments((prev) => (prev.some((c) => c._id === comment._id) ? prev : [...prev, comment]));
      }
    };
    const onUpdated = ({ documentId: dId, comment }) => {
      if (dId === documentId) {
        setComments((prev) => prev.map((c) => (c._id === comment._id ? comment : c)));
      }
    };
    socket.on('doc:comment-added', onAdded);
    socket.on('doc:comment-updated', onUpdated);
    return () => {
      socket.off('doc:comment-added', onAdded);
      socket.off('doc:comment-updated', onUpdated);
    };
  }, [socket, documentId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/documents/${documentId}/comments`, {
        body: body.trim(),
        lineNumber: lineNumber ? Number(lineNumber) : null,
        versionId: displayedVersion?._id || null,
        commentType: lineNumber ? 'inline' : 'general',
      });
      setComments((prev) =>
        prev.some((c) => c._id === res.data.comment._id) ? prev : [...prev, res.data.comment]
      );
      setBody('');
      setLineNumber('');
      toast.success('Comment posted');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to post comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleResolve = async (commentId) => {
    try {
      const res = await api.patch(`/documents/${documentId}/comments/${commentId}/resolve`);
      setComments((prev) => prev.map((c) => (c._id === commentId ? res.data.comment : c)));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Unable to update comment');
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-2xl shadow-card overflow-hidden">
      <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-brand-600" />
          Review Discussions & Inline Notes
        </h3>
        <span className="text-xs text-gray-500">{comments.length} comments</span>
      </div>

      <div className="p-4 space-y-3 max-h-[420px] overflow-y-auto">
        {loading ? (
          <div className="py-8 text-center text-sm text-gray-400">Loading discussions...</div>
        ) : comments.length === 0 ? (
          <div className="py-8 text-center text-sm text-gray-400">
            No comments yet. Start a review discussion below.
          </div>
        ) : (
          comments.map((c) => (
            <div
              key={c._id}
              className={`p-3.5 rounded-xl border transition-all ${
                c.resolved ? 'bg-gray-50 border-gray-200 opacity-75' : 'bg-white border-gray-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-gray-900">{c.author?.username || 'User'}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 capitalize">
                    {c.author?.role || 'member'}
                  </span>
                  {c.lineNumber && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono flex items-center gap-0.5">
                      <Hash className="h-2.5 w-2.5" />
                      Line {c.lineNumber}
                    </span>
                  )}
                  {c.versionId?.versionNumber && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 font-mono">
                      v{c.versionId.versionNumber}
                    </span>
                  )}
                  {c.resolved && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                      Resolved
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleResolve(c._id)}
                  className="text-[11px] font-medium text-gray-500 hover:text-brand-600 flex items-center gap-1"
                >
                  {c.resolved ? (
                    <>
                      <RotateCcw className="h-3 w-3" /> Reopen
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Resolve
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm text-gray-700 mt-1.5 whitespace-pre-wrap">{c.body}</p>
              <p className="text-[11px] text-gray-400 mt-1.5">
                {new Date(c.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t border-gray-100 bg-gray-50/40 space-y-2.5">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="1"
            value={lineNumber}
            onChange={(e) => setLineNumber(e.target.value)}
            placeholder="Line # (opt)"
            className="w-28 px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-brand-500"
          />
          <input
            type="text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Add a review comment or question..."
            className="flex-1 px-3.5 py-2 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-brand-500"
          />
          <button
            type="submit"
            disabled={submitting || !body.trim()}
            className="flex items-center gap-1.5 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white text-xs font-semibold rounded-xl"
          >
            <Send className="h-3.5 w-3.5" />
            Post
          </button>
        </div>
      </form>
    </div>
  );
}
