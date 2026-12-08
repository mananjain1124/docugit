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
import { mergeRequestService } from '../services';
import { MrStatusBadge } from './StatusBadge';
import DiffViewer from './DiffViewer';
import ConfirmModal from './ConfirmModal';
import { formatShortTime } from '../utils/format';
import toast from 'react-hot-toast';

export default function MergeRequestPanel({
  documentId,
  branches = [],
  currentBranch,
  isEditor,
  isApprover,
  onMerged,
  initialMrId = null,
}) {
  const [mrs, setMrs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedMrId, setSelectedMrId] = useState(initialMrId);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Create MR Modal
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
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const fetchMrs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await mergeRequestService.list(documentId, statusFilter);
      setMrs(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load merge requests');
    } finally {
      setLoading(false);
    }
  }, [documentId, statusFilter]);

  useEffect(() => {
    fetchMrs();
  }, [fetchMrs]);

  const loadDetail = useCallback(
    async (mrId) => {
      setSelectedMrId(mrId);
      setLoadingDetail(true);
      try {
        const data = await mergeRequestService.getDetail(documentId, mrId);
        setDetail(data);
        setResolutionText(data.mergePreview?.mergedContent || '');
        setMergeCommitMsg(
          `Merge branch '${data.mergeRequest.sourceBranch}' into '${data.mergeRequest.targetBranch}' (MR #${data.mergeRequest.mrNumber})`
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

  useEffect(() => {
    if (initialMrId) {
      loadDetail(initialMrId);
    }
  }, [initialMrId, loadDetail]);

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
      toast.error('Source branch, target branch, and title are required');
      return;
    }
    setCreating(true);
    try {
      const res = await mergeRequestService.create(documentId, createForm);
      toast.success(`Merge Request #${res.mergeRequest.mrNumber} created`);
      setShowCreateModal(false);
      await fetchMrs();
      loadDetail(res.mergeRequest._id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create merge request');
    } finally {
      setCreating(false);
    }
  };

  const handleReview = async (decision) => {
    if (!selectedMrId) return;
    if (decision === 'commented' && !reviewComment.trim()) {
      toast.error('Please enter a review comment');
      return;
    }
    setSubmittingReview(true);
    try {
      await mergeRequestService.review(documentId, selectedMrId, {
        decision,
        comment: reviewComment,
      });
      toast.success(`Submitted review: ${decision.replace('_', ' ')}`);
      setReviewComment('');
      await fetchMrs();
      await loadDetail(selectedMrId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Review failed');
    } finally {
      setSubmittingReview(false);
    }
  };

  const hasMarkers = /^(<<<<<<< |=======$|>>>>>>> )/m.test(resolutionText || '');

  const handleMerge = async (manual = false) => {
    if (!selectedMrId) return;
    if (manual && hasMarkers) {
      toast.error('Resolve all conflict markers (<<<<<<<, =======, >>>>>>>) before merging');
      return;
    }
    setMerging(true);
    try {
      const payload = manual
        ? { resolvedContent: resolutionText, commitMessage: mergeCommitMsg }
        : { commitMessage: mergeCommitMsg };
      const res = await mergeRequestService.merge(documentId, selectedMrId, payload);
      toast.success(`Merged into ${detail.mergeRequest.targetBranch} as v${res.mergedVersion.versionNumber}`);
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
      await mergeRequestService.close(documentId, selectedMrId);
      toast.success('Merge request closed');
      setConfirmCloseOpen(false);
      await fetchMrs();
      await loadDetail(selectedMrId);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to close merge request');
    }
  };

  if (selectedMrId && detail) {
    const { mergeRequest: mr, mergePreview, diff, comments } = detail;
    const isClosedOrMerged = mr.status === 'merged' || mr.status === 'closed';

    return (
      <div className="space-y-4">
        {/* MR Detail Header */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <button
                type="button"
                onClick={() => {
                  setSelectedMrId(null);
                  setDetail(null);
                }}
                className="text-xs font-semibold text-[#403F5E] hover:underline flex items-center gap-1 mb-2"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back to Merge Requests
              </button>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-lg font-bold text-[#36364A]">
                  #{mr.mrNumber} {mr.title}
                </h3>
                <MrStatusBadge status={mr.status} />
              </div>
              <div className="flex items-center gap-2 text-xs text-[#9292A5] mt-2 flex-wrap">
                <span className="px-2 py-0.5 bg-[#E9E5FF] text-[#36364A] rounded-md font-mono font-semibold">
                  {mr.sourceBranch}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md font-mono font-semibold">
                  {mr.targetBranch}
                </span>
                <span>• opened by {mr.createdBy?.username}</span>
                {mr.mergedVersionId && (
                  <span className="text-[#403F5E] font-semibold">
                    • Merged into v{mr.mergedVersionId.versionNumber}
                  </span>
                )}
              </div>
              {mr.description && (
                <p className="text-sm text-[#36364A] mt-3 leading-relaxed">{mr.description}</p>
              )}
            </div>

            {!isClosedOrMerged && isEditor && (
              <div className="flex items-center gap-2">
                {!mergePreview?.hasConflicts && (
                  <button
                    type="button"
                    onClick={() => handleMerge(false)}
                    disabled={merging}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
                  >
                    <GitMerge className="h-4 w-4" />
                    {merging ? 'Merging...' : 'Merge Branches'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmCloseOpen(true)}
                  className="px-3.5 py-2 bg-white border border-[#E3E3EA] hover:bg-red-50 hover:text-red-600 text-[#36364A] text-xs font-semibold rounded-xl"
                >
                  Close Request
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Conflict Detection & Interactive Resolution Editor */}
        {!isClosedOrMerged && mergePreview?.hasConflicts && (
          <div className="bg-white border border-amber-300 rounded-2xl p-5 shadow-card space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#36364A]">
                  {mergePreview.conflicts.length} Merge Conflict{mergePreview.conflicts.length > 1 ? 's' : ''} Detected
                </h4>
                <p className="text-xs text-[#9292A5] mt-0.5">
                  Choose a resolution strategy per conflict or manually edit the combined result below before merging.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {mergePreview.conflicts.map((c) => (
                <div key={c.id} className="border border-[#E3E3EA] rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2.5 bg-[#F0F0F5] border-b border-[#E3E3EA] flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-bold text-[#36364A] flex items-center gap-1.5">
                      <Wrench className="h-3.5 w-3.5 text-[#403F5E]" />
                      Conflict #{c.index}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => applyQuickChoices({ ...conflictChoices, [c.id]: 'source' })}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                          conflictChoices[c.id] === 'source'
                            ? 'bg-[#403F5E] text-white border-[#403F5E]'
                            : 'bg-white text-[#36364A] border-[#E3E3EA] hover:bg-[#E9E5FF]'
                        }`}
                      >
                        Accept Incoming ({mr.sourceBranch})
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickChoices({ ...conflictChoices, [c.id]: 'target' })}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                          conflictChoices[c.id] === 'target'
                            ? 'bg-[#403F5E] text-white border-[#403F5E]'
                            : 'bg-white text-[#36364A] border-[#E3E3EA] hover:bg-[#E9E5FF]'
                        }`}
                      >
                        Accept Current ({mr.targetBranch})
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickChoices({ ...conflictChoices, [c.id]: 'both' })}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                          conflictChoices[c.id] === 'both'
                            ? 'bg-[#403F5E] text-white border-[#403F5E]'
                            : 'bg-white text-[#36364A] border-[#E3E3EA] hover:bg-[#E9E5FF]'
                        }`}
                      >
                        Accept Both
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E3E3EA] text-xs font-mono">
                    <div className="p-3 bg-[#E9E5FF]/25">
                      <p className="text-[11px] font-sans font-semibold text-[#403F5E] mb-1">
                        Incoming ({mr.sourceBranch})
                      </p>
                      <pre className="whitespace-pre-wrap text-[#36364A]">
                        {c.sourceLines.join('\n') || '(deleted)'}
                      </pre>
                    </div>
                    <div className="p-3 bg-emerald-50/40">
                      <p className="text-[11px] font-sans font-semibold text-emerald-700 mb-1">
                        Current ({mr.targetBranch})
                      </p>
                      <pre className="whitespace-pre-wrap text-[#36364A]">
                        {c.targetLines.join('\n') || '(deleted)'}
                      </pre>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#36364A]">
                  Manual Conflict Resolution Output
                </label>
                {hasMarkers ? (
                  <span className="text-[11px] font-semibold text-red-600">
                    Remove all conflict markers before merging
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    Conflict markers cleared — ready to merge
                  </span>
                )}
              </div>
              <textarea
                value={resolutionText}
                onChange={(e) => setResolutionText(e.target.value)}
                rows={10}
                className="w-full p-4 bg-[#F0F0F5]/40 border border-[#E3E3EA] rounded-xl font-mono text-xs text-[#36364A] focus:outline-none focus:bg-white focus:border-[#A69AEF]"
              />
              {isEditor && (
                <div className="flex items-center gap-3 mt-3 flex-wrap">
                  <input
                    type="text"
                    value={mergeCommitMsg}
                    onChange={(e) => setMergeCommitMsg(e.target.value)}
                    placeholder="Merge commit message..."
                    className="flex-1 min-w-[220px] px-3.5 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs text-[#36364A]"
                  />
                  <button
                    type="button"
                    disabled={merging || hasMarkers}
                    onClick={() => handleMerge(true)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-40 text-white text-xs font-semibold rounded-xl"
                  >
                    <GitMerge className="h-4 w-4" />
                    {merging ? 'Merging...' : 'Resolve Conflict & Merge'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Diff Preview */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card">
          <h4 className="text-sm font-bold text-[#36364A] mb-3">
            Diff Preview ({mr.targetBranch} → {mr.sourceBranch})
          </h4>
          {loadingDetail ? (
            <div className="py-8 text-center text-xs text-[#9292A5]">Loading 3-way preview...</div>
          ) : (
            <DiffViewer diffData={diff} />
          )}
        </div>

        {/* Review Decisions & Comments */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card space-y-4">
          <h4 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#403F5E]" />
            Review Decisions &amp; Discussion ({(mr.decisions?.length || 0) + (comments?.length || 0)})
          </h4>

          {mr.decisions?.length > 0 && (
            <div className="space-y-2">
              {mr.decisions.map((d, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs p-3 bg-[#F0F0F5]/60 rounded-xl border border-[#E3E3EA]"
                >
                  {d.decision === 'approved' || d.decision === 'merged' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  ) : d.decision === 'changes_requested' || d.decision === 'closed' ? (
                    <XCircle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  ) : (
                    <MessageSquare className="h-4 w-4 text-[#403F5E] mt-0.5 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        <span className="font-semibold text-[#36364A]">{d.user?.username || 'User'}</span>{' '}
                        <span className="text-[#9292A5] capitalize">{d.decision.replace('_', ' ')}</span>
                      </span>
                      <span className="text-[10px] text-[#9292A5]">{formatShortTime(d.createdAt)}</span>
                    </div>
                    {d.comment && <p className="text-[#36364A] mt-1">{d.comment}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isClosedOrMerged && (
            <div className="space-y-3 pt-2 border-t border-[#E3E3EA]">
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Write review feedback or decision notes..."
                className="w-full p-3 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
              />
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={submittingReview}
                  onClick={() => handleReview('commented')}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#F0F0F5] hover:bg-[#E9E5FF] text-[#36364A] text-xs font-semibold rounded-xl"
                >
                  <Send className="h-3.5 w-3.5" />
                  Post Comment
                </button>
                {isApprover && (
                  <>
                    <button
                      type="button"
                      disabled={submittingReview}
                      onClick={() => handleReview('approved')}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-[#403F5E] hover:bg-[#36354F] text-white text-xs font-semibold rounded-xl"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Approve Review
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

        <ConfirmModal
          isOpen={confirmCloseOpen}
          title={`Close Merge Request #${mr.mrNumber}?`}
          message="Closing this Merge Request will mark it closed without merging branch commits."
          confirmText="Close Request"
          danger
          onConfirm={handleCloseMr}
          onCancel={() => setConfirmCloseOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
            <GitPullRequest className="h-4 w-4 text-[#403F5E]" />
            Merge Requests
          </h3>
          <p className="text-xs text-[#9292A5] mt-0.5">
            Propose merges across branches, preview 3-way diffs, and resolve overlapping edits.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs font-medium text-[#36364A]"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="merged">Merged</option>
            <option value="closed">Closed</option>
          </select>

          {isEditor && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              disabled={branches.length < 2}
              title={branches.length < 2 ? 'Create a feature branch first to open a Merge Request' : ''}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-40 text-white text-xs font-semibold rounded-xl"
            >
              <Plus className="h-4 w-4" />
              New Merge Request
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-10 text-center text-sm text-[#9292A5]">
          Loading merge requests...
        </div>
      ) : mrs.length === 0 ? (
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-10 text-center shadow-card">
          <GitPullRequest className="h-9 w-9 text-[#9292A5] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#36364A]">No merge requests found</p>
          <p className="text-xs text-[#9292A5] mt-1">
            Create a feature branch, commit edits, and submit a Merge Request into another branch.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3E3EA] bg-[#F0F0F5]/60 text-[11px] font-bold uppercase tracking-wider text-[#9292A5]">
                  <th className="py-3 px-4">Request</th>
                  <th className="py-3 px-4">Branches</th>
                  <th className="py-3 px-4">Creator</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E3EA] text-xs">
                {mrs.map((mr) => (
                  <tr
                    key={mr._id}
                    onClick={() => loadDetail(mr._id)}
                    className="hover:bg-[#F0F0F5]/50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#9292A5]">#{mr.mrNumber}</span>
                        <span className="font-semibold text-[#36364A]">{mr.title}</span>
                        {mr.hasConflicts && mr.status !== 'merged' && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 rounded-full">
                            {mr.conflictCount} conflict{mr.conflictCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <span className="text-[#403F5E] font-semibold">{mr.sourceBranch}</span> →{' '}
                      <span className="text-emerald-700 font-semibold">{mr.targetBranch}</span>
                    </td>
                    <td className="py-3 px-4 text-[#9292A5]">{mr.createdBy?.username}</td>
                    <td className="py-3 px-4 text-[#9292A5]">{formatShortTime(mr.createdAt)}</td>
                    <td className="py-3 px-4">
                      <MrStatusBadge status={mr.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="px-3 py-1 bg-[#E9E5FF] text-[#36364A] font-semibold rounded-lg">
                        Inspect
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#36354F]/40 backdrop-blur-[1px] p-4">
          <div className="bg-white border border-[#E3E3EA] rounded-2xl p-6 max-w-md w-full shadow-modal animate-scale-in">
            <h3 className="text-base font-bold text-[#36364A] mb-4 flex items-center gap-2">
              <GitPullRequest className="h-4.5 w-4.5 text-[#403F5E]" />
              Create Merge Request
            </h3>
            <form onSubmit={handleCreateMr} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#36364A] mb-1">Source Branch</label>
                  <select
                    value={createForm.sourceBranch}
                    onChange={(e) => setCreateForm({ ...createForm, sourceBranch: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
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
                  <label className="block text-xs font-semibold text-[#36364A] mb-1">Target Branch</label>
                  <select
                    value={createForm.targetBranch}
                    onChange={(e) => setCreateForm({ ...createForm, targetBranch: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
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
                <label className="block text-xs font-semibold text-[#36364A] mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
                  placeholder="Summary of proposed merge"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#36364A] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
                  placeholder="Optional details for reviewers..."
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#36364A] border border-[#E3E3EA] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
                >
                  {creating ? 'Creating...' : 'Submit Merge Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
