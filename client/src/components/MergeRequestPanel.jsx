import { useState, useEffect, useCallback } from 'react';
import {
  GitPullRequest,
  GitMerge,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Plus,
  ArrowRight,
  ChevronLeft,
  ShieldCheck,
  Send,
  Wrench,
} from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import DiffViewer from './DiffViewer';

const STATUS_BADGES = {
  open: 'bg-blue-50 text-blue-700 border-blue-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  changes_requested: 'bg-amber-50 text-amber-700 border-amber-200',
  merged: 'bg-purple-50 text-purple-700 border-purple-200',
  closed: 'bg-gray-100 text-gray-600 border-gray-200',
};

export default function MergeRequestPanel({
  documentId,
  branches = [],
  currentBranch,
  isEditor,
  isApprover,
  onMerged,
}) {
  const [mrs, setMrs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMrId, setSelectedMrId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Create MR form
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    sourceBranch: '',
    targetBranch: 'main',
  });
  const [creating, setCreating] = useState(false);

  // Review state
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Conflict resolution state
  const [resolutionText, setResolutionText] = useState('');
  const [mergeCommitMsg, setMergeCommitMsg] = useState('');
  const [merging, setMerging] = useState(false);
  const [conflictChoices, setConflictChoices] = useState({});

  const fetchMrs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/documents/${documentId}/merge-requests`);
      setMrs(res.data || []);
    } catch (err) {
      toast.error('Failed to load merge requests');
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    fetchMrs();
  }, [fetchMrs]);

  const loadDetail = useCallback(
    async (mrId) => {
      setSelectedMrId(mrId);
      setLoadingDetail(true);
      try {
        const res = await api.get(`/documents/${documentId}/merge-requests/${mrId}`);
        setDetail(res.data);
        setResolutionText(res.data.mergePreview?.mergedContent || '');
        setMergeCommitMsg(
          `Merge branch '${res.data.mergeRequest.sourceBranch}' into '${res.data.mergeRequest.targetBranch}' (MR #${res.data.mergeRequest.mrNumber})`
        );
        setConflictChoices({});
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to load merge request details');
      } finally {
        setLoadingDetail(false);
      }
    },
    [documentId]
  );

  // Rebuild resolved text from chunk choices
  const applyQuickChoices = (nextChoices) => {
    setConflictChoices(nextChoices);
    if (!detail?.mergePreview?.chunks) return;
    const rebuilt = detail.mergePreview.chunks
      .map((chunk) => {
        if (chunk.type === 'clean') {
          return chunk.lines.join('\n');
        }
        const choice = nextChoices[chunk.id];
        if (choice === 'source') return chunk.sourceLines.join('\n');
        if (choice === 'target') return chunk.targetLines.join('\n');
        if (choice === 'both') return [...chunk.sourceLines, ...chunk.targetLines].join('\n');
        return [
          `<<<<<<< ${detail.mergeRequest.sourceBranch}`,
          ...chunk.sourceLines,
          '=======',
          ...chunk.targetLines,
          `>>>>>>> ${detail.mergeRequest.targetBranch}`,
        ].join('\n');
      })
      .join('\n');
    setResolutionText(rebuilt);
  };

  const handleOpenCreateModal = () => {
    const defaultSrc =
      branches.find((b) => b.name === currentBranch && !b.isDefault)?.name ||
      branches.find((b) => !b.isDefault)?.name ||
      '';
    setCreateForm({
      title: defaultSrc ? `Merge ${defaultSrc} into main` : '',
      description: '',
      sourceBranch: defaultSrc,
      targetBranch: branches.find((b) => b.isDefault)?.name || 'main',
    });
    setShowCreateModal(true);
  };

  const handleCreateMr = async (e) => {
    e.preventDefault();
    if (!createForm.sourceBranch || !createForm.targetBranch || !createForm.title.trim()) {
      toast.error('Please select branches and enter a title');
      return;
    }
    setCreating(true);
    try {
      const res = await api.post(`/documents/${documentId}/merge-requests`, createForm);
      toast.success(`Merge Request #${res.data.mergeRequest.mrNumber} created!`);
      setShowCreateModal(false);
      await fetchMrs();
      loadDetail(res.data.mergeRequest._id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create merge request');
    } finally {
      setCreating(false);
    }
  };

  const handleReview = async (decision) => {
    if (!selectedMrId) return;
    if (decision === 'commented' && !reviewComment.trim()) {
      toast.error('Enter a comment before posting');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.post(`/documents/${documentId}/merge-requests/${selectedMrId}/review`, {
        decision,
        comment: reviewComment,
      });
      toast.success(`Review submitted: ${decision.replace('_', ' ')}`);
      setReviewComment('');
      await fetchMrs();
      await loadDetail(selectedMrId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const hasMarkers = /^(<<<<<<< |=======$|>>>>>>> )/m.test(resolutionText || '');

  const handleMerge = async (manual = false) => {
    if (!selectedMrId) return;
    if (manual && hasMarkers) {
      toast.error('Please resolve all <<<<<<< / ======= / >>>>>>> conflict markers first');
      return;
    }
    setMerging(true);
    try {
      const payload = manual
        ? { resolvedContent: resolutionText, commitMessage: mergeCommitMsg }
        : { commitMessage: mergeCommitMsg };
      const res = await api.post(`/documents/${documentId}/merge-requests/${selectedMrId}/merge`, payload);
      toast.success(`Merged as v${res.data.mergedVersion.versionNumber}!`);
      await fetchMrs();
      await loadDetail(selectedMrId);
      if (onMerged) onMerged();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Merge failed');
      await loadDetail(selectedMrId);
    } finally {
      setMerging(false);
    }
  };

  const handleCloseMr = async () => {
    try {
      await api.post(`/documents/${documentId}/merge-requests/${selectedMrId}/close`);
      toast.success('Merge request closed');
      await fetchMrs();
      await loadDetail(selectedMrId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to close MR');
    }
  };

  // Detail View
  if (selectedMrId && detail) {
    const { mergeRequest: mr, mergePreview, diff, comments } = detail;
    const isClosedOrMerged = mr.status === 'merged' || mr.status === 'closed';

    return (
      <div className="space-y-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <button
                onClick={() => {
                  setSelectedMrId(null);
                  setDetail(null);
                }}
                className="text-xs text-brand-600 hover:text-brand-800 font-medium flex items-center gap-1 mb-2"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back to all Merge Requests
              </button>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-lg font-bold text-gray-900">
                  #{mr.mrNumber} {mr.title}
                </h3>
                <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border capitalize ${STATUS_BADGES[mr.status]}`}>
                  {mr.status.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-500 mt-1.5 flex-wrap">
                <span className="px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded-md font-semibold">
                  {mr.sourceBranch}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md font-semibold">
                  {mr.targetBranch}
                </span>
                <span>• opened by {mr.createdBy?.username}</span>
                {mr.mergedVersionId && (
                  <span className="text-purple-700 font-medium">
                    • Merged into v{mr.mergedVersionId.versionNumber}
                  </span>
                )}
              </div>
              {mr.description && <p className="text-sm text-gray-600 mt-3">{mr.description}</p>}
            </div>

            {!isClosedOrMerged && isEditor && (
              <div className="flex items-center gap-2">
                {!mergePreview?.hasConflicts && (
                  <button
                    onClick={() => handleMerge(false)}
                    disabled={merging}
                    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-sm"
                  >
                    <GitMerge className="h-4 w-4" />
                    {merging ? 'Merging...' : 'Auto-Merge 3-Way'}
                  </button>
                )}
                <button
                  onClick={handleCloseMr}
                  className="px-3 py-2 bg-white border border-gray-300 hover:bg-red-50 hover:text-red-600 text-gray-600 text-sm font-medium rounded-xl"
                >
                  Close MR
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Conflict Detection & Interactive Resolution UI */}
        {!isClosedOrMerged && mergePreview?.hasConflicts && (
          <div className="bg-amber-50/70 border border-amber-300 rounded-2xl p-5 shadow-card space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-amber-900">
                    {mergePreview.conflicts.length} Merge Conflict{mergePreview.conflicts.length > 1 ? 's' : ''} Detected
                  </h4>
                  <p className="text-xs text-amber-800">
                    Both branches modified overlapping lines. Choose a resolution per conflict or edit the combined output directly below.
                  </p>
                </div>
              </div>
            </div>

            {/* Conflict Cards */}
            <div className="space-y-3">
              {mergePreview.conflicts.map((c) => (
                <div key={c.id} className="bg-white border border-amber-200 rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2 bg-amber-100/60 border-b border-amber-200 flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                      <Wrench className="h-3.5 w-3.5" />
                      Conflict #{c.index}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyQuickChoices({ ...conflictChoices, [c.id]: 'source' })}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-all ${
                          conflictChoices[c.id] === 'source'
                            ? 'bg-purple-600 text-white border-purple-600'
                            : 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50'
                        }`}
                      >
                        Accept Incoming ({mr.sourceBranch})
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickChoices({ ...conflictChoices, [c.id]: 'target' })}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-all ${
                          conflictChoices[c.id] === 'target'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                        }`}
                      >
                        Accept Current ({mr.targetBranch})
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickChoices({ ...conflictChoices, [c.id]: 'both' })}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-all ${
                          conflictChoices[c.id] === 'both'
                            ? 'bg-brand-600 text-white border-brand-600'
                            : 'bg-white text-brand-700 border-brand-200 hover:bg-brand-50'
                        }`}
                      >
                        Accept Both
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200 text-xs font-mono">
                    <div className="p-3 bg-purple-50/40">
                      <p className="text-[11px] font-sans font-semibold text-purple-700 mb-1">
                        Incoming ({mr.sourceBranch})
                      </p>
                      <pre className="whitespace-pre-wrap text-gray-800">{c.sourceLines.join('\n') || '(deleted)'}</pre>
                    </div>
                    <div className="p-3 bg-emerald-50/40">
                      <p className="text-[11px] font-sans font-semibold text-emerald-700 mb-1">
                        Current ({mr.targetBranch})
                      </p>
                      <pre className="whitespace-pre-wrap text-gray-800">{c.targetLines.join('\n') || '(deleted)'}</pre>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Editable Final Merged Output */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-gray-800">
                  Final Resolved Document Editor
                </label>
                {hasMarkers ? (
                  <span className="text-[11px] font-semibold text-red-600">
                    Unresolved conflict markers still present
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    All conflict markers resolved — ready to merge
                  </span>
                )}
              </div>
              <textarea
                value={resolutionText}
                onChange={(e) => setResolutionText(e.target.value)}
                rows={10}
                className="w-full p-4 bg-white border border-gray-300 rounded-xl font-mono text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
              {isEditor && (
                <div className="flex items-center gap-3 mt-3 flex-wrap">
                  <input
                    type="text"
                    value={mergeCommitMsg}
                    onChange={(e) => setMergeCommitMsg(e.target.value)}
                    placeholder="Merge commit message..."
                    className="flex-1 min-w-[220px] px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs"
                  />
                  <button
                    type="button"
                    disabled={merging || hasMarkers}
                    onClick={() => handleMerge(true)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold rounded-xl shadow-sm"
                  >
                    <GitMerge className="h-4 w-4" />
                    {merging ? 'Completing Merge...' : 'Resolve Conflicts & Complete Merge'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Line Comparison Diff */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-card">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">
            Changes Comparison ({mr.targetBranch} → {mr.sourceBranch})
          </h4>
          {loadingDetail ? (
            <div className="py-8 text-center text-sm text-gray-400">Computing 3-way merge & diff...</div>
          ) : (
            <DiffViewer diffData={diff} />
          )}
        </div>

        {/* Review Decisions & Discussion */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card space-y-4">
          <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-brand-600" />
            Review Decisions & Discussion ({(mr.decisions?.length || 0) + (comments?.length || 0)})
          </h4>

          {mr.decisions?.length > 0 && (
            <div className="space-y-2">
              {mr.decisions.map((d, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs p-2.5 bg-gray-50 rounded-xl border border-gray-100">
                  {d.decision === 'approved' || d.decision === 'merged' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  ) : d.decision === 'changes_requested' || d.decision === 'closed' ? (
                    <XCircle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  ) : (
                    <MessageSquare className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                  )}
                  <div>
                    <span className="font-semibold text-gray-900">{d.user?.username || 'User'}</span>{' '}
                    <span className="text-gray-600 capitalize">{d.decision.replace('_', ' ')}</span>
                    {d.comment && <p className="text-gray-700 mt-1">{d.comment}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isClosedOrMerged && (
            <div className="space-y-2.5 pt-2 border-t border-gray-100">
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Write a review comment or decision feedback..."
                className="w-full p-3 bg-white border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => handleReview('commented')}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold rounded-xl"
                >
                  <Send className="h-3.5 w-3.5" />
                  Comment
                </button>
                {isApprover && (
                  <>
                    <button
                      type="button"
                      disabled={submittingReview}
                      onClick={() => handleReview('approved')}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Approve MR
                    </button>
                    <button
                      type="button"
                      disabled={submittingReview}
                      onClick={() => handleReview('changes_requested')}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-xl"
                    >
                      Request Changes
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // List View
  return (
    <div className="space-y-4">
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-card flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <GitPullRequest className="h-4 w-4 text-brand-600" />
            Merge Requests
          </h3>
          <p className="text-xs text-gray-500">
            Propose branch merges, inspect 3-way diffs, resolve overlapping conflicts, and track reviewer sign-off.
          </p>
        </div>
        {isEditor && (
          <button
            onClick={handleOpenCreateModal}
            disabled={branches.length < 2}
            title={branches.length < 2 ? 'Create a feature branch first to open a Merge Request' : ''}
            className="flex items-center gap-1.5 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white text-xs font-semibold rounded-xl shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New Merge Request
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-400">
          Loading merge requests...
        </div>
      ) : mrs.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center shadow-card">
          <GitPullRequest className="h-10 w-10 text-gray-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-gray-700">No merge requests yet</p>
          <p className="text-xs text-gray-400 mt-1">
            Create a feature branch, commit edits, and open a Merge Request to merge back into main.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {mrs.map((mr) => (
            <div
              key={mr._id}
              onClick={() => loadDetail(mr._id)}
              className="bg-white border border-gray-200 hover:border-brand-300 rounded-2xl p-4 cursor-pointer transition-all shadow-card flex items-center justify-between gap-4 flex-wrap"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-gray-400">#{mr.mrNumber}</span>
                  <h4 className="text-sm font-semibold text-gray-900 truncate">{mr.title}</h4>
                  <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border capitalize ${STATUS_BADGES[mr.status]}`}>
                    {mr.status.replace('_', ' ')}
                  </span>
                  {mr.hasConflicts && mr.status !== 'merged' && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 rounded-full flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      {mr.conflictCount} conflict{mr.conflictCount > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500 mt-1.5">
                  <span className="font-mono text-purple-700 font-medium">{mr.sourceBranch}</span>
                  <span>→</span>
                  <span className="font-mono text-emerald-700 font-medium">{mr.targetBranch}</span>
                  <span>• by {mr.createdBy?.username}</span>
                </div>
              </div>
              <span className="text-xs font-semibold text-brand-600">Inspect →</span>
            </div>
          ))}
        </div>
      )}

      {/* Create MR Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px]">
          <div className="bg-white border border-gray-200 rounded-2xl p-6 max-w-md w-full mx-4 shadow-modal">
            <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
              <GitPullRequest className="h-5 w-5 text-brand-600" />
              Create Merge Request
            </h3>
            <form onSubmit={handleCreateMr} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Source Branch</label>
                  <select
                    value={createForm.sourceBranch}
                    onChange={(e) => setCreateForm({ ...createForm, sourceBranch: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                  >
                    <option value="">Select branch</option>
                    {branches.map((b) => (
                      <option key={b._id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Target Branch</label>
                  <select
                    value={createForm.targetBranch}
                    onChange={(e) => setCreateForm({ ...createForm, targetBranch: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                  >
                    {branches.map((b) => (
                      <option key={b._id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                  placeholder="Summary of proposed changes"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                  placeholder="Explain why these changes should be merged..."
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
                >
                  {creating ? 'Creating...' : 'Create Merge Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
