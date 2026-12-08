import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Send, CheckCircle2, RotateCcw, Hash } from 'lucide-react';
import { commentService } from '../services';
import { useSocket } from '../context/SocketContext';
import { formatShortTime } from '../utils/format';
import toast from 'react-hot-toast';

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
      const data = await commentService.list(documentId, { scope: 'document' });
      setComments(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load comments');
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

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
      const res = await commentService.create(documentId, {
        body: body.trim(),
        lineNumber: lineNumber ? Number(lineNumber) : null,
        versionId: displayedVersion?._id || null,
        commentType: lineNumber ? 'inline' : 'general',
      });
      setComments((prev) =>
        prev.some((c) => c._id === res.comment._id) ? prev : [...prev, res.comment]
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
      const res = await commentService.toggleResolve(documentId, commentId);
      setComments((prev) => prev.map((c) => (c._id === commentId ? res.comment : c)));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Unable to update comment');
    }
  };

  return (
    <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[#E3E3EA] bg-[#F0F0F5]/60 flex items-center justify-between">
        <h3 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#403F5E]" />
          Comments &amp; Line-Referenced Discussions
        </h3>
        <span className="text-xs font-semibold text-[#9292A5]">{comments.length} comments</span>
      </div>

      <div className="p-4 space-y-3 max-h-[420px] overflow-y-auto">
        {loading ? (
          <div className="py-8 text-center text-xs text-[#9292A5]">Loading comments...</div>
        ) : comments.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#9292A5]">
            No comments yet. Post a general comment or reference a specific line number.
          </div>
        ) : (
          comments.map((c) => (
            <div
              key={c._id}
              className={`p-3.5 rounded-xl border transition-colors ${
                c.resolved ? 'bg-[#F0F0F5]/60 border-[#E3E3EA] opacity-75' : 'bg-white border-[#E3E3EA]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#36364A]">{c.author?.username || 'User'}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F0F0F5] text-[#9292A5] capitalize font-semibold">
                    {c.author?.role || 'member'}
                  </span>
                  {c.lineNumber && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E9E5FF] text-[#403F5E] font-mono font-semibold flex items-center gap-0.5">
                      <Hash className="h-2.5 w-2.5" />
                      Line {c.lineNumber}
                    </span>
                  )}
                  {c.versionId?.versionNumber && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F0F0F5] text-[#403F5E] font-mono font-semibold">
                      v{c.versionId.versionNumber}
                    </span>
                  )}
                  {c.resolved && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                      Resolved
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleResolve(c._id)}
                  className="text-[11px] font-semibold text-[#9292A5] hover:text-[#403F5E] flex items-center gap-1"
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
              <p className="text-sm text-[#36364A] mt-1.5 whitespace-pre-wrap">{c.body}</p>
              <p className="text-[11px] text-[#9292A5] mt-1.5">{formatShortTime(c.createdAt)}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t border-[#E3E3EA] bg-[#F0F0F5]/50">
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <input
            type="number"
            min="1"
            value={lineNumber}
            onChange={(e) => setLineNumber(e.target.value)}
            placeholder="Line # (opt)"
            className="w-28 px-3 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
          />
          <input
            type="text"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a comment or inline note..."
            className="flex-1 min-w-[200px] px-3.5 py-2 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
          />
          <button
            type="submit"
            disabled={submitting || !body.trim()}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-40 text-white text-xs font-semibold rounded-xl"
          >
            <Send className="h-3.5 w-3.5" />
            Post
          </button>
        </div>
      </form>
    </div>
  );
}
