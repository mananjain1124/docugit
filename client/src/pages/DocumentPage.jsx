import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  RotateCcw,
  CheckCircle,
  GitCompare,
  History,
  FileText,
  Shield,
  Edit3,
  Eye,
  X,
  ChevronRight,
  Users,
  GitBranch,
  GitPullRequest,
  MessageSquare,
  Settings,
  Download,
  Trash2,
  Plus,
  Info,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { useDocuments } from '../context/DocumentContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  documentService,
  versionService,
  branchService,
  accessControlService,
} from '../services';
import BranchDropdown from '../components/BranchDropdown';
import NewBranchModal from '../components/NewBranchModal';
import VersionTimeline from '../components/VersionTimeline';
import DocumentViewer from '../components/DocumentViewer';
import MergeRequestPanel from '../components/MergeRequestPanel';
import WorkflowBanner from '../components/WorkflowBanner';
import CommentsPanel from '../components/CommentsPanel';
import AccessControlModal from '../components/AccessControlModal';
import ConfirmModal from '../components/ConfirmModal';
import { WorkflowStatusBadge } from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import { getDocumentPermissions } from '../utils/permissions';
import { formatDate, downloadTextFile } from '../utils/format';
import toast from 'react-hot-toast';

const ACTION_BADGES = {
  CREATE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  EDIT: 'bg-blue-50 text-blue-700 border-blue-200',
  ROLLBACK: 'bg-amber-50 text-amber-700 border-amber-200',
  APPROVE: 'bg-[#E9E5FF] text-[#403F5E] border-[#D6CEFF]',
  ACCESS_CHANGE: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  BRANCH_CREATE: 'bg-[#E9E5FF] text-[#36364A] border-[#D6CEFF]',
  BRANCH_DELETE: 'bg-red-50 text-red-700 border-red-200',
  MR_CREATE: 'bg-sky-50 text-sky-700 border-sky-200',
  MR_REVIEW: 'bg-violet-50 text-violet-700 border-violet-200',
  MR_MERGE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MR_CLOSE: 'bg-[#F0F0F5] text-[#9292A5] border-[#E3E3EA]',
  WORKFLOW_TRANSITION: 'bg-[#E9E5FF] text-[#403F5E] border-[#D6CEFF]',
  COMMENT_CREATE: 'bg-teal-50 text-teal-700 border-teal-200',
};

export default function DocumentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const {
    currentDocument,
    versions,
    branches,
    currentBranch,
    setCurrentBranch,
    createBranch,
    fetchDocument,
    fetchVersions,
    fetchBranches,
  } = useDocuments();

  const {
    socket,
    presenceByDoc,
    joinDocumentRoom,
    leaveDocumentRoom,
    updateBranchPresence,
  } = useSocket();

  const activeCollaborators = presenceByDoc[id] || [];

  const [displayedVersion, setDisplayedVersion] = useState(null);
  const [latestVersion, setLatestVersion] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [compareSelection, setCompareSelection] = useState([]);
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'content');
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [insights, setInsights] = useState(null);
  const [requestingAccess, setRequestingAccess] = useState(false);

  const [showRollbackModal, setShowRollbackModal] = useState(false);
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState(null);
  const [branchFilter, setBranchFilter] = useState('all');
  const [showAccessModal, setShowAccessModal] = useState(false);

  const loadDocument = useCallback(async () => {
    try {
      const data = await fetchDocument(id);
      await fetchVersions(id, 1, null);
      try {
        const insightsData = await documentService.getInsights(id);
        setInsights(insightsData);
      } catch {
        // Non-blocking
      }

      const head = data.currentVersion;
      setLatestVersion(head);
      if (head) {
        setDisplayedVersion(head);
        setEditContent(head.content || '');
      }
    } catch {
      toast.error('Failed to load document');
      navigate('/documents');
    }
  }, [id, fetchDocument, fetchVersions, navigate]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument]);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) setActiveTab(tabParam);
  }, [searchParams]);

  useEffect(() => {
    joinDocumentRoom(id, currentBranch);
    return () => leaveDocumentRoom(id);
  }, [id, joinDocumentRoom, leaveDocumentRoom]);

  useEffect(() => {
    updateBranchPresence(id, currentBranch);
  }, [id, currentBranch, updateBranchPresence]);

  useEffect(() => {
    if (!socket) return;
    const onRefresh = ({ documentId: dId }) => {
      if (dId === id) {
        loadDocument();
      }
    };
    socket.on('doc:version-created', onRefresh);
    socket.on('doc:workflow-updated', onRefresh);
    return () => {
      socket.off('doc:version-created', onRefresh);
      socket.off('doc:workflow-updated', onRefresh);
    };
  }, [socket, id, loadDocument]);

  const handleSwitchBranch = async (branchName) => {
    try {
      setCurrentBranch(branchName);
      const data = await branchService.get(id, branchName);
      const targetBranch = data.branch;
      if (targetBranch?.headVersionId) {
        setDisplayedVersion(targetBranch.headVersionId);
        setEditContent(targetBranch.headVersionId.content || '');
        setLatestVersion(targetBranch.headVersionId);
      }
      setIsEditing(false);
      await fetchVersions(id, 1, branchFilter === 'current' ? branchName : null);
      toast.success(`Switched to branch "${branchName}"`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to switch branch');
    }
  };

  const handleCreateBranch = async (name, fromVersionId) => {
    setCreatingBranch(true);
    try {
      const newBranch = await createBranch(id, name, fromVersionId || displayedVersion?._id);
      toast.success(`Created branch "${newBranch.name}"`);
      setShowBranchModal(false);
      await fetchBranches(id);
      await handleSwitchBranch(newBranch.name);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create branch');
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleDeleteBranch = async () => {
    if (!branchToDelete) return;
    try {
      await branchService.remove(id, branchToDelete);
      toast.success(`Deleted branch "${branchToDelete}"`);
      setBranchToDelete(null);
      await fetchBranches(id);
      if (currentBranch === branchToDelete) {
        await handleSwitchBranch(currentDocument?.defaultBranch || 'main');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete branch');
    }
  };

  const handleSelectVersion = async (versionId) => {
    try {
      const res = await versionService.getVersion(versionId);
      setDisplayedVersion(res.version);
      setEditContent(res.version.content || '');
      setIsEditing(false);
    } catch {
      toast.error('Failed to load version');
    }
  };

  const handleCompareSelect = (versionId) => {
    setCompareSelection((prev) => {
      if (prev.includes(versionId)) return prev.filter((vid) => vid !== versionId);
      if (prev.length >= 2) return [prev[1], versionId];
      return [...prev, versionId];
    });
  };

  const handleCompare = () => {
    if (compareSelection.length === 2) {
      navigate(`/diff?version1=${compareSelection[0]}&version2=${compareSelection[1]}&docId=${id}`);
    }
  };

  const handleSaveVersion = async () => {
    if (!editContent.trim()) {
      toast.error('Content cannot be empty');
      return;
    }
    if (!commitMessage.trim()) {
      toast.error('Commit message is required');
      return;
    }
    setSaving(true);
    try {
      const res = await versionService.createVersion(id, {
        content: editContent,
        message: commitMessage.trim(),
        branch: currentBranch,
      });
      toast.success(`Committed v${res.version.versionNumber} on "${currentBranch}"`);
      setCommitMessage('');
      setIsEditing(false);
      await loadDocument();
      await fetchBranches(id);
    } catch (err) {
      if (err.response?.status === 409) {
        toast.error('No changes detected on this branch.');
      } else {
        toast.error(err.response?.data?.error || 'Failed to save version');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async () => {
    if (!displayedVersion) return;
    try {
      const res = await versionService.rollback(displayedVersion._id, currentBranch);
      toast.success(`Rolled back cleanly as v${res.version.versionNumber} on "${currentBranch}"`);
      setShowRollbackModal(false);
      await loadDocument();
      await fetchBranches(id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Rollback failed');
    }
  };

  const handleApproveVersion = async () => {
    if (!displayedVersion) return;
    try {
      await versionService.approve(displayedVersion._id);
      toast.success(`Version v${displayedVersion.versionNumber} approved`);
      setDisplayedVersion((v) => ({ ...v, isApproved: true }));
      await loadDocument();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Approval failed');
    }
  };

  const loadAuditLog = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const data = await documentService.getAuditLog(id);
      setAuditLogs(data.logs || []);
    } catch {
      toast.error('Failed to load audit log');
    } finally {
      setLoadingAudit(false);
    }
  }, [id]);

  useEffect(() => {
    if (activeTab === 'audit') loadAuditLog();
  }, [activeTab, loadAuditLog]);

  const handleRequestAccess = async () => {
    setRequestingAccess(true);
    try {
      await accessControlService.requestAccess(id, 'editor');
      toast.success('Access request sent to document owner');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit access request');
    } finally {
      setRequestingAccess(false);
    }
  };

  const perms = getDocumentPermissions(currentDocument, user);
  const isLatestVersion =
    displayedVersion?._id ===
    (latestVersion?._id || currentDocument?.currentVersionId?._id || currentDocument?.currentVersionId);

  if (!currentDocument) {
    return (
      <AppLayout>
        <LoadingState message="Loading document workspace..." />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-4">
        {/* Document Workspace Header */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 sm:p-5 shadow-card">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/documents')}
                className="p-2 rounded-xl border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A] flex-shrink-0"
                title="Back to Documents"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[#9292A5] mb-1">
                  <button
                    type="button"
                    onClick={() => navigate('/documents')}
                    className="hover:text-[#36364A]"
                  >
                    Documents
                  </button>
                  <ChevronRight className="h-3 w-3" />
                  <span className="truncate">{currentDocument.title}</span>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg font-bold text-[#36364A] truncate">{currentDocument.title}</h1>
                  <BranchDropdown
                    branches={branches}
                    currentBranch={currentBranch}
                    onSelectBranch={handleSwitchBranch}
                    onCreateBranchClick={() => setShowBranchModal(true)}
                    onDeleteBranch={(bName) => setBranchToDelete(bName)}
                    isEditor={perms.isEditor}
                  />
                  <WorkflowStatusBadge status={currentDocument.workflowStatus} />
                </div>

                <div className="flex items-center gap-3 text-xs text-[#9292A5] mt-1.5 flex-wrap">
                  <span>Owner: {currentDocument.accessControl?.owner?.username || currentDocument.createdBy?.username}</span>
                  {displayedVersion && (
                    <span className="font-semibold text-[#403F5E]">
                      Viewing v{displayedVersion.versionNumber}
                      {isLatestVersion && ' (HEAD)'}
                    </span>
                  )}
                  {displayedVersion?.isApproved && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle className="h-3.5 w-3.5" /> Version Approved
                    </span>
                  )}
                  {insights && (
                    <span className="inline-flex items-center gap-1 text-[#36364A]">
                      <Users className="h-3.5 w-3.5 text-[#403F5E]" />
                      {insights.contributors} contributors
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {activeCollaborators.length > 0 && (
                <div
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E9E5FF] border border-[#D6CEFF] rounded-xl text-xs font-semibold text-[#403F5E]"
                  title={activeCollaborators
                    .map((u) => `${u.username} (${u.activeBranch})`)
                    .join(', ')}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  {activeCollaborators.length} viewing now
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    `${currentDocument.title}-v${displayedVersion?.versionNumber || 1}`,
                    displayedVersion?.content || editContent
                  );
                  toast.success('Downloaded version text');
                }}
                className="flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A] text-xs font-semibold rounded-xl"
                title="Download current version text"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>

              {perms.isPublicViewer && (
                <button
                  type="button"
                  onClick={handleRequestAccess}
                  disabled={requestingAccess}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
                >
                  <Shield className="h-3.5 w-3.5" />
                  {requestingAccess ? 'Sending...' : 'Request Edit Access'}
                </button>
              )}

              {perms.isOwner && (
                <button
                  type="button"
                  onClick={() => setShowAccessModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A] text-xs font-semibold rounded-xl"
                >
                  <Settings className="h-3.5 w-3.5 text-[#403F5E]" />
                  Access &amp; Settings
                </button>
              )}

              {compareSelection.length === 2 && (
                <button
                  type="button"
                  onClick={handleCompare}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#403F5E] hover:bg-[#36354F] text-white text-xs font-semibold rounded-xl"
                >
                  <GitCompare className="h-3.5 w-3.5" />
                  Compare Selected
                </button>
              )}

              {perms.isApprover && displayedVersion && !displayedVersion.isApproved && (
                <button
                  type="button"
                  onClick={handleApproveVersion}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Approve v{displayedVersion.versionNumber}
                </button>
              )}

              {perms.isEditor && displayedVersion && !isLatestVersion && (
                <button
                  type="button"
                  onClick={() => setShowRollbackModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-xl"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Rollback to v{displayedVersion.versionNumber}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Multi-Stage Workflow Banner */}
        <WorkflowBanner documentId={id} onTransitioned={loadDocument} />

        {/* Main Workspace Grid: Content Area + Version Timeline Sidebar */}
        <div className="flex flex-col lg:flex-row gap-5">
          {/* Left / Main Workspace */}
          <div className="flex-1 min-w-0 space-y-4">
            {/* Navigation Tabs */}
            <div className="inline-flex flex-wrap items-center gap-1 bg-white border border-[#E3E3EA] p-1 rounded-2xl shadow-card">
              {[
                { key: 'content', label: 'Editor & Viewer', icon: FileText },
                { key: 'merge-requests', label: 'Merge Requests', icon: GitPullRequest },
                { key: 'comments', label: 'Comments', icon: MessageSquare },
                { key: 'branches', label: 'Branches', icon: GitBranch },
                { key: 'info', label: 'Permissions & Info', icon: Info },
                { key: 'audit', label: 'Audit Log', icon: History },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setActiveTab(t.key)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#E9E5FF] text-[#36364A]'
                        : 'text-[#9292A5] hover:text-[#36364A] hover:bg-[#F0F0F5]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'content' && (
              <div className="space-y-4">
                {perms.isEditor && (
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isLatestVersion && !isEditing) {
                          toast(
                            `Editing older v${displayedVersion?.versionNumber}. Saving commits a new version on "${currentBranch}".`,
                            { icon: 'ℹ️' }
                          );
                        }
                        setIsEditing(!isEditing);
                      }}
                      className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                        isEditing
                          ? 'bg-[#403F5E] border-[#403F5E] text-white'
                          : 'bg-white border-[#E3E3EA] text-[#36364A] hover:bg-[#F0F0F5]'
                      }`}
                    >
                      {isEditing ? (
                        <>
                          <Edit3 className="h-3.5 w-3.5" /> Editing Mode
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" /> View Mode — Switch to Edit
                        </>
                      )}
                    </button>

                    {!isLatestVersion && (
                      <span className="text-xs px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl font-medium">
                        Viewing historical version v{displayedVersion?.versionNumber}
                      </span>
                    )}
                  </div>
                )}

                <div className="bg-white border border-[#E3E3EA] rounded-2xl overflow-hidden shadow-card">
                  {isEditing ? (
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full min-h-[480px] p-5 bg-transparent text-[#36364A] text-sm font-mono resize-y focus:outline-none leading-relaxed"
                      placeholder="Enter document text..."
                      autoFocus
                    />
                  ) : (
                    <DocumentViewer content={editContent} />
                  )}
                </div>

                {isEditing && (
                  <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card space-y-3">
                    <p className="text-xs text-[#9292A5] flex items-center gap-1.5 flex-wrap">
                      Commit target branch:
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#E9E5FF] text-[#36364A] font-mono font-semibold rounded-md">
                        <GitBranch className="h-3 w-3" />
                        {currentBranch}
                      </span>
                    </p>
                    <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                      <input
                        type="text"
                        placeholder="Commit message (e.g. Updated section 2 overview)"
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) handleSaveVersion();
                        }}
                        className="flex-1 min-w-[220px] px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
                      />
                      <button
                        type="button"
                        onClick={handleSaveVersion}
                        disabled={saving || !commitMessage.trim()}
                        className="flex items-center gap-1.5 px-4 py-2.5 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-40 text-white text-xs font-semibold rounded-xl"
                      >
                        <Save className="h-4 w-4" />
                        {saving ? 'Committing...' : 'Commit New Version'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditing(false);
                          setEditContent(displayedVersion?.content || '');
                        }}
                        className="p-2.5 border border-[#E3E3EA] text-[#9292A5] hover:text-red-600 rounded-xl"
                        title="Discard edits"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'merge-requests' && (
              <MergeRequestPanel
                documentId={id}
                branches={branches}
                currentBranch={currentBranch}
                isEditor={perms.isEditor}
                isApprover={perms.isApprover}
                onMerged={loadDocument}
              />
            )}

            {activeTab === 'comments' && (
              <CommentsPanel documentId={id} displayedVersion={displayedVersion} />
            )}

            {activeTab === 'branches' && (
              <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E3E3EA] flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#36364A]">Document Branches ({branches.length})</h3>
                    <p className="text-xs text-[#9292A5]">
                      Default branch <span className="font-mono">main</span> cannot be deleted.
                    </p>
                  </div>
                  {perms.isEditor && (
                    <button
                      type="button"
                      onClick={() => setShowBranchModal(true)}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-[#403F5E] hover:bg-[#36354F] text-white text-xs font-semibold rounded-xl"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      New Branch
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E3E3EA] bg-[#F0F0F5]/60 text-[11px] font-bold uppercase tracking-wider text-[#9292A5]">
                        <th className="py-3 px-4">Branch</th>
                        <th className="py-3 px-4">HEAD Version</th>
                        <th className="py-3 px-4">Base Version</th>
                        <th className="py-3 px-4">Created By</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E3EA] text-xs">
                      {branches.map((b) => (
                        <tr key={b._id} className="hover:bg-[#F0F0F5]/40">
                          <td className="py-3 px-4 font-mono font-semibold text-[#36364A]">
                            {b.name}
                            {b.isDefault && (
                              <span className="ml-2 px-1.5 py-0.5 text-[10px] font-sans bg-[#403F5E] text-white rounded">
                                default
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#403F5E]">
                            v{b.headVersionId?.versionNumber || '—'}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#9292A5]">
                            v{b.baseVersionId?.versionNumber || '—'}
                          </td>
                          <td className="py-3 px-4 text-[#9292A5]">
                            {b.createdBy?.username || 'System'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSwitchBranch(b.name)}
                                className={`px-3 py-1 rounded-lg font-semibold ${
                                  b.name === currentBranch
                                    ? 'bg-[#E9E5FF] text-[#36364A]'
                                    : 'border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A]'
                                }`}
                              >
                                {b.name === currentBranch ? 'Active' : 'Switch'}
                              </button>
                              {perms.isEditor && !b.isDefault && (
                                <button
                                  type="button"
                                  onClick={() => setBranchToDelete(b.name)}
                                  className="p-1.5 rounded-lg border border-[#E3E3EA] text-[#9292A5] hover:text-red-600 hover:bg-red-50"
                                  title={`Delete ${b.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'info' && (
              <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#36364A]">Document Information &amp; ACLs</h3>
                  {perms.isOwner && (
                    <button
                      type="button"
                      onClick={() => setShowAccessModal(true)}
                      className="px-3.5 py-1.5 bg-[#403F5E] text-white text-xs font-semibold rounded-xl"
                    >
                      Manage Access &amp; Metadata
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#F0F0F5]/60 border border-[#E3E3EA]">
                    <p className="text-[#9292A5] font-semibold">Visibility</p>
                    <p className="text-[#36364A] font-bold capitalize mt-1">{currentDocument.visibility}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F0F0F5]/60 border border-[#E3E3EA]">
                    <p className="text-[#9292A5] font-semibold">Last Updated</p>
                    <p className="text-[#36364A] font-bold mt-1">{formatDate(currentDocument.updatedAt)}</p>
                  </div>
                </div>

                {currentDocument.description && (
                  <div className="text-xs">
                    <p className="font-semibold text-[#9292A5] mb-1">Description</p>
                    <p className="text-[#36364A]">{currentDocument.description}</p>
                  </div>
                )}

                {currentDocument.tags?.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-[#9292A5] mb-1.5">Tags</p>
                    <div className="flex flex-wrap gap-1.5">
                      {currentDocument.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2.5 py-1 bg-[#E9E5FF] text-[#36364A] text-xs font-semibold rounded-lg"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {[
                    { title: 'Editors', list: currentDocument.accessControl?.editors || [] },
                    { title: 'Approvers', list: currentDocument.accessControl?.approvers || [] },
                    { title: 'Viewers', list: currentDocument.accessControl?.viewers || [] },
                  ].map((group) => (
                    <div key={group.title} className="p-3.5 rounded-xl border border-[#E3E3EA]">
                      <p className="font-bold text-[#36364A] mb-2">
                        {group.title} ({group.list.length})
                      </p>
                      {group.list.length === 0 ? (
                        <p className="text-[#9292A5]">None assigned</p>
                      ) : (
                        <ul className="space-y-1 text-[#36364A]">
                          {group.list.map((u) => (
                            <li key={u._id || u} className="truncate">
                              • {u.username || u}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'audit' && (
              <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E3E3EA] bg-[#F0F0F5]/60 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#36364A]">Document Audit Trail</h3>
                  <button
                    type="button"
                    onClick={loadAuditLog}
                    className="text-xs font-semibold text-[#403F5E] hover:underline"
                  >
                    Refresh
                  </button>
                </div>
                {loadingAudit ? (
                  <div className="py-10 text-center text-xs text-[#9292A5]">Loading audit log...</div>
                ) : auditLogs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#9292A5]">No audit events logged yet.</div>
                ) : (
                  <div className="divide-y divide-[#E3E3EA]">
                    {auditLogs.map((log) => (
                      <div key={log._id} className="px-4 py-3 flex items-start justify-between gap-3 text-xs">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded-md border flex-shrink-0 ${
                              ACTION_BADGES[log.action] || 'bg-[#F0F0F5] text-[#36364A] border-[#E3E3EA]'
                            }`}
                          >
                            {log.action}
                          </span>
                          <p className="text-[#36364A]">
                            <span className="font-semibold">{log.performedBy?.username || 'System'}</span>{' '}
                            • {log.action.replace(/_/g, ' ').toLowerCase()}
                            {log.metadata?.versionNumber && (
                              <span className="font-mono font-semibold text-[#403F5E] ml-1">
                                v{log.metadata.versionNumber}
                              </span>
                            )}
                            {log.metadata?.branchName && (
                              <span className="font-mono text-[#9292A5] ml-1">
                                ({log.metadata.branchName})
                              </span>
                            )}
                          </p>
                        </div>
                        <span className="text-[11px] text-[#9292A5] flex-shrink-0">
                          {formatDate(log.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Secondary Panel: Version Timeline */}
          <aside className="w-full lg:w-80 flex-shrink-0">
            <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden lg:sticky lg:top-20">
              <div className="p-4 border-b border-[#E3E3EA] bg-[#F0F0F5]/60">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
                    <History className="h-4 w-4 text-[#403F5E]" />
                    Version History
                  </h2>
                  <span className="text-xs font-semibold text-[#9292A5]">{versions.length}</span>
                </div>

                <div className="flex items-center gap-1 mt-3 bg-white border border-[#E3E3EA] p-0.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setBranchFilter('all');
                      fetchVersions(id, 1, null);
                    }}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      branchFilter === 'all' ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5]'
                    }`}
                  >
                    All Branches
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBranchFilter('current');
                      fetchVersions(id, 1, currentBranch);
                    }}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold transition-colors truncate px-1 ${
                      branchFilter === 'current' ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5]'
                    }`}
                  >
                    {currentBranch}
                  </button>
                </div>

                {compareSelection.length > 0 && (
                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#403F5E]">
                      {compareSelection.length}/2 selected for diff
                    </span>
                    <button
                      type="button"
                      onClick={() => setCompareSelection([])}
                      className="text-[#9292A5] hover:text-red-600"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              <div className="max-h-[540px] overflow-y-auto p-2.5">
                <VersionTimeline
                  versions={versions}
                  currentVersionId={latestVersion?._id || currentDocument.currentVersionId?._id || currentDocument.currentVersionId}
                  selectedVersionId={displayedVersion?._id}
                  onSelect={handleSelectVersion}
                  onCompareSelect={handleCompareSelect}
                  compareSelection={compareSelection}
                />
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Confirmation Modals */}
      <ConfirmModal
        isOpen={showRollbackModal}
        title={`Rollback to v${displayedVersion?.versionNumber}?`}
        message={`This creates a NEW version on "${currentBranch}" using content from v${displayedVersion?.versionNumber}. Existing version history remains preserved.`}
        confirmText={`Rollback to v${displayedVersion?.versionNumber}`}
        danger
        onConfirm={handleRollback}
        onCancel={() => setShowRollbackModal(false)}
      />

      <ConfirmModal
        isOpen={Boolean(branchToDelete)}
        title={`Delete branch "${branchToDelete}"?`}
        message="This removes the branch pointer while keeping committed versions in audit history."
        confirmText="Delete Branch"
        danger
        onConfirm={handleDeleteBranch}
        onCancel={() => setBranchToDelete(null)}
      />

      <NewBranchModal
        isOpen={showBranchModal}
        onClose={() => setShowBranchModal(false)}
        onCreate={handleCreateBranch}
        baseVersionNumber={displayedVersion?.versionNumber || 1}
        versions={versions}
        selectedFromVersionId={displayedVersion?._id}
        loading={creatingBranch}
      />

      {showAccessModal && (
        <AccessControlModal
          document={currentDocument}
          onClose={() => setShowAccessModal(false)}
          onUpdated={loadDocument}
        />
      )}
    </AppLayout>
  );
}
