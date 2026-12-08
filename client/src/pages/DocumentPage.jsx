import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDocuments } from '../context/DocumentContext';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import VersionTimeline from '../components/VersionTimeline';
import ConfirmModal from '../components/ConfirmModal';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Save, RotateCcw, CheckCircle, GitCompare, History,
  FileText, Shield, Edit3, Eye, X, ChevronRight, User as OwnerIcon, Edit2, ShieldCheck, Users, GitBranch,
  GitPullRequest, MessageSquare, Settings
} from 'lucide-react';
import BranchDropdown from '../components/BranchDropdown';
import NewBranchModal from '../components/NewBranchModal';
import MergeRequestPanel from '../components/MergeRequestPanel';
import WorkflowBanner from '../components/WorkflowBanner';
import CommentsPanel from '../components/CommentsPanel';
import AccessControlModal from '../components/AccessControlModal';
import { useSocket } from '../context/SocketContext';

export default function DocumentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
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

  // The version currently displayed in the content panel (can be any version from timeline)
  const [displayedVersion, setDisplayedVersion] = useState(null);
  // The latest version of the document (always the HEAD)
  const [latestVersion, setLatestVersion] = useState(null);

  const [editContent, setEditContent] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [compareSelection, setCompareSelection] = useState([]);
  const [showRollbackModal, setShowRollbackModal] = useState(false);
  const [activeTab, setActiveTab] = useState('content');
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [insights, setInsights] = useState(null);
  const [requestingAccess, setRequestingAccess] = useState(false);

  // Branching states
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [branchFilter, setBranchFilter] = useState('all');
  const [showAccessModal, setShowAccessModal] = useState(false);

  const {
    socket,
    presenceByDoc,
    joinDocumentRoom,
    leaveDocumentRoom,
    updateBranchPresence,
  } = useSocket();
  const activeCollaborators = presenceByDoc[id] || [];

  // Load document and versions, set initial displayed version to the latest
  const loadDocument = useCallback(async () => {
    try {
      const data = await fetchDocument(id);
      const versionData = await fetchVersions(id);

      try {
        const insightsRes = await api.get(`/documents/${id}/insights`);
        setInsights(insightsRes.data);
      } catch (err) {
        console.error('Failed to load insights', err);
      }

      // Set the latest (current HEAD) version
      const head = data.currentVersion;
      setLatestVersion(head);

      // Default display is the latest version
      if (head) {
        setDisplayedVersion(head);
        setEditContent(head.content || '');
      }
    } catch (err) {
      toast.error('Failed to load document');
      navigate('/');
    }
  }, [id, fetchDocument, fetchVersions, navigate]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument]);

  useEffect(() => {
    joinDocumentRoom(id, currentBranch);
    return () => leaveDocumentRoom(id);
  }, [id, joinDocumentRoom, leaveDocumentRoom]);

  useEffect(() => {
    updateBranchPresence(id, currentBranch);
  }, [id, currentBranch, updateBranchPresence]);

  useEffect(() => {
    if (!socket) return;
    const onDocRefresh = ({ documentId: dId }) => {
      if (dId === id) {
        loadDocument();
      }
    };
    socket.on('doc:version-created', onDocRefresh);
    socket.on('doc:workflow-updated', onDocRefresh);
    return () => {
      socket.off('doc:version-created', onDocRefresh);
      socket.off('doc:workflow-updated', onDocRefresh);
    };
  }, [socket, id, loadDocument]);

  const handleSwitchBranch = async (branchName) => {
    try {
      setCurrentBranch(branchName);
      const res = await api.get(`/documents/${id}/branches/${encodeURIComponent(branchName)}`);
      const targetBranch = res.data.branch;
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

  const handleCreateBranch = async (name) => {
    setCreatingBranch(true);
    try {
      const newBranch = await createBranch(id, name, displayedVersion?._id);
      toast.success(`🌿 Created branch "${newBranch.name}"!`);
      setShowBranchModal(false);
      if (fetchBranches) await fetchBranches(id);
      await handleSwitchBranch(newBranch.name);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create branch');
    } finally {
      setCreatingBranch(false);
    }
  };

  // When user clicks a version in the timeline — fetch full version content and display it
  const handleSelectVersion = async (versionId) => {
    try {
      const res = await api.get(`/versions/${versionId}`);
      const v = res.data.version;
      setDisplayedVersion(v);
      setEditContent(v.content || '');
      setIsEditing(false); // switching versions exits editing mode
    } catch (err) {
      toast.error('Failed to fetch version');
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

  // Creates a NEW version from current editor content on the active branch
  const handleSaveVersion = async () => {
    if (!editContent.trim()) {
      toast.error('Content cannot be empty');
      return;
    }
    if (!commitMessage.trim()) {
      toast.error('A commit message is required to save a new version');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post(`/documents/${id}/version`, {
        content: editContent,
        message: commitMessage,
        branch: currentBranch,
      });
      toast.success(`✅ Version v${res.data.version.versionNumber} committed on "${currentBranch}"!`);
      setCommitMessage('');
      setIsEditing(false);
      await loadDocument();
      if (fetchBranches) await fetchBranches(id);
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to save version';
      // 409 = identical content — give a helpful message
      if (err.response?.status === 409) {
        toast.error('⚠️ No changes detected on this branch. Edit the content before committing.');
      } else {
        toast.error(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  // Rollback creates a NEW version with the SELECTED (displayed) version's content
  const handleRollback = async () => {
    if (!displayedVersion) return;
    try {
      const res = await api.post(`/versions/${displayedVersion._id}/rollback`, {
        branch: currentBranch,
      });
      toast.success(`↩️ Rolled back! New version v${res.data.version.versionNumber} created on "${currentBranch}".`);
      setShowRollbackModal(false);
      await loadDocument();
      if (fetchBranches) await fetchBranches(id);
    } catch (err) {
      const msg = err.response?.data?.error || 'Rollback failed';
      toast.error(msg);
    }
  };

  // Approve the SELECTED (displayed) version
  const handleApprove = async () => {
    if (!displayedVersion) return;
    try {
      await api.post(`/versions/${displayedVersion._id}/approve`);
      toast.success(`✅ Version v${displayedVersion.versionNumber} approved!`);
      // Update displayed version locally to show approved badge immediately
      setDisplayedVersion((v) => ({ ...v, isApproved: true }));
      await loadDocument();
    } catch (err) {
      const msg = err.response?.data?.error || 'Approval failed';
      toast.error(msg);
    }
  };

  const loadAuditLog = async () => {
    setLoadingAudit(true);
    try {
      const res = await api.get(`/documents/${id}/audit`);
      setAuditLogs(res.data.logs || []);
    } catch (err) {
      toast.error('Failed to load audit log');
    } finally {
      setLoadingAudit(false);
    }
  };

  const handleRequestAccess = async () => {
    setRequestingAccess(true);
    try {
      await api.post(`/documents/${id}/request-access`, { role: 'editor' });
      toast.success('Access request sent successfully! Owner will be notified.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send request');
    } finally {
      setRequestingAccess(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'audit') loadAuditLog();
  }, [activeTab]);

  // Permission checks — liberal: owner, admin, or any listed editor/approver
  const isOwner =
    currentDocument?.accessControl?.owner?._id === user?.id ||
    currentDocument?.accessControl?.owner === user?.id;

  const hasExplicitRole =
    isOwner ||
    currentDocument?.accessControl?.editors?.some((e) => (e._id || e) === user?.id) ||
    currentDocument?.accessControl?.viewers?.some((v) => (v._id || v) === user?.id) ||
    currentDocument?.accessControl?.approvers?.some((a) => (a._id || a) === user?.id) ||
    currentDocument?.createdBy?._id === user?.id;

  const isPublicViewer = currentDocument?.visibility === 'public' && !hasExplicitRole && user?.role !== 'admin';

  const isEditor =
    isOwner ||
    user?.role === 'admin' ||
    currentDocument?.accessControl?.editors?.some((e) => (e._id || e) === user?.id);
    
  const isApprover =
    isOwner ||
    user?.role === 'admin' ||
    currentDocument?.accessControl?.approvers?.some((a) => (a._id || a) === user?.id);

  // Determine if displayed version is the latest HEAD
  const isLatestVersion =
    displayedVersion?._id === (latestVersion?._id || currentDocument?.currentVersionId?._id || currentDocument?.currentVersionId);

  const isDisplayedApproved = displayedVersion?.isApproved;

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  const getActionColor = (action) => {
    const map = {
      CREATE: 'text-emerald-700 bg-emerald-50 border border-emerald-200',
      EDIT: 'text-blue-700 bg-blue-50 border border-blue-200',
      ROLLBACK: 'text-amber-700 bg-amber-50 border border-amber-200',
      APPROVE: 'text-purple-700 bg-purple-50 border border-purple-200',
      ACCESS_CHANGE: 'text-cyan-700 bg-cyan-50 border border-cyan-200',
      BRANCH_CREATE: 'text-indigo-700 bg-indigo-50 border border-indigo-200',
      BRANCH_DELETE: 'text-rose-700 bg-rose-50 border border-rose-200',
      MR_CREATE: 'text-sky-700 bg-sky-50 border border-sky-200',
      MR_REVIEW: 'text-violet-700 bg-violet-50 border border-violet-200',
      MR_MERGE: 'text-emerald-700 bg-emerald-50 border border-emerald-200',
      MR_CLOSE: 'text-gray-700 bg-gray-100 border border-gray-200',
      WORKFLOW_TRANSITION: 'text-fuchsia-700 bg-fuchsia-50 border border-fuchsia-200',
      COMMENT_CREATE: 'text-teal-700 bg-teal-50 border border-teal-200',
    };
    return map[action] || 'text-gray-600 bg-gray-50 border border-gray-200';
  };

  if (!currentDocument) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex justify-center items-center">
          <div className="flex flex-col items-center gap-3">
            <div className="animate-spin h-8 w-8 border-2 border-brand-200 border-t-brand-600 rounded-full" />
            <span className="text-sm text-gray-400">Loading document...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      {/* ── Top Bar ────────────────────────────────────────────── */}
      <div className="bg-white border-b border-gray-200 sticky top-[60px] z-40 shadow-nav">
        <div className="max-w-[1600px] mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            {/* Breadcrumb + Title */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => navigate('/')}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors flex-shrink-0"
                title="Back to documents"
              >
                <ArrowLeft className="h-5 w-5 text-gray-400" />
              </button>

              {/* Breadcrumb */}
              <div className="flex items-center gap-1.5 text-sm text-gray-400">
                <span className="hover:text-gray-600 cursor-pointer" onClick={() => navigate('/')}>Documents</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <h1 className="text-base font-semibold text-gray-900 flex items-center gap-2 truncate">
                    <FileText className="h-4 w-4 text-brand-600 flex-shrink-0" />
                    {currentDocument.title}
                  </h1>
                  <BranchDropdown
                    branches={branches}
                    currentBranch={currentBranch}
                    onSelectBranch={handleSwitchBranch}
                    onCreateBranchClick={() => setShowBranchModal(true)}
                    isEditor={isEditor}
                  />
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5 flex-wrap">
                  <span>by {currentDocument.createdBy?.username}</span>
                  {insights && (
                     <span className="flex items-center gap-3 border-l border-gray-200 pl-3">
                       <span title="Owner" className="flex items-center gap-1 font-medium"><OwnerIcon className="h-3 w-3 text-emerald-600" /> {insights.owner}</span>
                       <span title="Editors" className="flex items-center gap-1 font-medium"><Edit2 className="h-3 w-3 text-blue-600" /> {insights.editors}</span>
                       <span title="Viewers" className="flex items-center gap-1 font-medium"><Eye className="h-3 w-3 text-purple-600" /> {insights.viewers}</span>
                       <span title="Approvers" className="flex items-center gap-1 font-medium"><ShieldCheck className="h-3 w-3 text-amber-600" /> {insights.approvers}</span>
                       <span title="Contributors" className="flex items-center gap-1 text-brand-600 font-medium px-1.5 py-0.5 bg-brand-50 rounded-md"><Users className="h-3 w-3" /> {insights.contributors}</span>
                     </span>
                  )}
                  {displayedVersion && (
                    <span className="text-brand-600 font-medium border-l border-gray-200 pl-3">
                      Viewing v{displayedVersion.versionNumber}
                      {isLatestVersion && <span className="ml-1 text-emerald-600">(latest)</span>}
                    </span>
                  )}
                  {isDisplayedApproved && (
                    <span className="flex items-center gap-1 text-emerald-600">
                      <CheckCircle className="h-3 w-3" /> Approved
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons — all operate on the DISPLAYED (selected) version */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Live Presence Collaborators */}
              {activeCollaborators.length > 0 && (
                <div
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-xl"
                  title={`Active viewers: ${activeCollaborators.map((u) => `${u.username} (${u.activeBranch})`).join(', ')}`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {activeCollaborators.length} online
                  </span>
                </div>
              )}

              {/* Owner: Manage Access & Tags */}
              {isOwner && (
                <button
                  onClick={() => setShowAccessModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-xl transition-all shadow-sm"
                  title="Manage Collaborators, Tags & Visibility"
                >
                  <Settings className="h-4 w-4 text-gray-500" />
                  <span className="hidden md:inline">Access & Tags</span>
                </button>
              )}

              {/* Request Access — for public viewers */}
              {isPublicViewer && (
                <button
                  onClick={handleRequestAccess}
                  disabled={requestingAccess}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-all active:scale-[0.98] shadow-sm"
                  title="Request Editor Access"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {requestingAccess ? 'Requesting...' : 'Request Edit Access'}
                </button>
              )}

              {/* Compare — shown when 2 versions ticked */}
              {compareSelection.length === 2 && (
                <button
                  onClick={handleCompare}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-xl transition-all active:scale-[0.98] shadow-sm"
                >
                  <GitCompare className="h-4 w-4" />
                  Compare Selected
                </button>
              )}

              {/* Approve — shown when displayed version is NOT yet approved and user is approver */}
              {isApprover && displayedVersion && !isDisplayedApproved && (
                <button
                  onClick={handleApprove}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-xl transition-all active:scale-[0.98] shadow-sm"
                  title={`Approve version v${displayedVersion.versionNumber}`}
                >
                  <Shield className="h-4 w-4" />
                  Approve v{displayedVersion.versionNumber}
                </button>
              )}

              {/* Rollback — shown for editors when viewing a non-latest version */}
              {isEditor && displayedVersion && !isLatestVersion && (
                <button
                  onClick={() => setShowRollbackModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium rounded-xl transition-all active:scale-[0.98] shadow-sm"
                  title={`Rollback to v${displayedVersion.versionNumber}`}
                >
                  <RotateCcw className="h-4 w-4" />
                  Rollback to v{displayedVersion.versionNumber}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Content ────────────────────────────────────────── */}
      <div className="max-w-[1600px] mx-auto px-4 py-6 page-enter">
        <div className="flex gap-6">

          {/* ── SIDEBAR: Version Timeline ──────────────────────── */}
          <div className="w-72 flex-shrink-0">
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden sticky top-32 shadow-card">
              <div className="p-3.5 border-b border-gray-100 bg-gray-50/50">
                <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                  <History className="h-4 w-4 text-brand-600" />
                  Version History
                  <span className="ml-auto text-xs text-gray-400 font-normal">{versions.length} versions</span>
                </h2>

                {/* Branch filter pills */}
                <div className="flex items-center gap-1 mt-2.5 bg-gray-100 p-0.5 rounded-lg w-full text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setBranchFilter('all');
                      fetchVersions(id, 1, null);
                    }}
                    className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-all ${
                      branchFilter === 'all'
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    All Commits
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBranchFilter('current');
                      fetchVersions(id, 1, currentBranch);
                    }}
                    className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-all flex items-center justify-center gap-1 ${
                      branchFilter === 'current'
                        ? 'bg-white text-purple-700 shadow-sm'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    <GitBranch className="h-3 w-3" />
                    <span className="truncate max-w-[80px]">{currentBranch}</span>
                  </button>
                </div>
                {compareSelection.length > 0 && (
                  <p className="text-[11px] text-purple-600 mt-1.5 font-medium">
                    {compareSelection.length}/2 selected — {compareSelection.length < 2 ? 'pick one more to compare' : 'ready to compare!'}
                  </p>
                )}
                {compareSelection.length > 0 && (
                  <button
                    onClick={() => setCompareSelection([])}
                    className="text-[11px] text-gray-400 hover:text-red-500 mt-0.5 flex items-center gap-1 transition-colors"
                  >
                    <X className="h-3 w-3" /> Clear selection
                  </button>
                )}
              </div>
              <div className="max-h-[calc(100vh-260px)] overflow-y-auto p-2">
                <VersionTimeline
                  versions={versions}
                  currentVersionId={currentDocument.currentVersionId?._id || currentDocument.currentVersionId}
                  selectedVersionId={displayedVersion?._id}
                  onSelect={handleSelectVersion}
                  onCompareSelect={handleCompareSelect}
                  compareSelection={compareSelection}
                />
              </div>
            </div>
          </div>

          {/* ── MAIN PANEL ──────────────────────────────────────── */}
          <div className="flex-1 min-w-0">

            {/* Approval Lifecycle Banner */}
            <WorkflowBanner documentId={id} onTransitioned={loadDocument} />

            {/* Tab Switcher */}
            <div className="flex items-center gap-0.5 mb-4 bg-gray-100 p-1 rounded-xl w-fit flex-wrap">
              <button
                onClick={() => setActiveTab('content')}
                className={`flex items-center gap-2 px-4 py-2 text-sm rounded-lg transition-all font-medium ${
                  activeTab === 'content' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <FileText className="h-4 w-4" />
                Content
              </button>
              <button
                onClick={() => setActiveTab('merge-requests')}
                className={`flex items-center gap-2 px-4 py-2 text-sm rounded-lg transition-all font-medium ${
                  activeTab === 'merge-requests' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <GitPullRequest className="h-4 w-4" />
                Merge Requests
              </button>
              <button
                onClick={() => setActiveTab('comments')}
                className={`flex items-center gap-2 px-4 py-2 text-sm rounded-lg transition-all font-medium ${
                  activeTab === 'comments' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                Comments
              </button>
              <button
                onClick={() => setActiveTab('audit')}
                className={`flex items-center gap-2 px-4 py-2 text-sm rounded-lg transition-all font-medium ${
                  activeTab === 'audit' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <History className="h-4 w-4" />
                Audit Log
              </button>
            </div>

            {activeTab === 'content' ? (
              <div className="space-y-4">
                {/* Edit mode toggle — only for editors viewing the LATEST version */}
                {isEditor && (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        if (!isLatestVersion && !isEditing) {
                          toast('ℹ️ You are editing an old version. Committing will create a new version from this content.', {
                            duration: 4000,
                            icon: '📋',
                          });
                        }
                        setIsEditing(!isEditing);
                      }}
                      className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-all border ${
                        isEditing
                          ? 'bg-brand-600 border-brand-600 text-white shadow-sm shadow-brand-200'
                          : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400'
                      }`}
                    >
                      {isEditing
                        ? <><Edit3 className="h-4 w-4" /> Editing Mode</>
                        : <><Eye className="h-4 w-4" /> View Mode — Click to Edit</>}
                    </button>

                    {!isLatestVersion && (
                      <span className="text-xs px-2.5 py-1.5 bg-amber-50 border border-amber-200 text-amber-700 rounded-lg font-medium">
                        Viewing v{displayedVersion?.versionNumber} — not the latest
                      </span>
                    )}
                  </div>
                )}

                {/* Content Area */}
                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-card">
                  {isEditing ? (
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full min-h-[520px] p-5 bg-transparent text-gray-800 text-sm font-mono resize-y focus:outline-none leading-relaxed"
                      placeholder="Enter document content..."
                      autoFocus
                    />
                  ) : activeTab === 'merge-requests' ? (
              <MergeRequestPanel
                documentId={id}
                branches={branches}
                currentBranch={currentBranch}
                isEditor={isEditor}
                isApprover={isApprover}
                onMerged={loadDocument}
              />
            ) : activeTab === 'comments' ? (
              <CommentsPanel documentId={id} displayedVersion={displayedVersion} />
            ) : (
                    <pre className="p-5 text-sm text-gray-700 font-mono whitespace-pre-wrap break-words min-h-[520px] leading-relaxed">
                      {editContent || 'No content.'}
                    </pre>
                  )}
                </div>

                {/* Commit Controls — shown in edit mode */}
                {isEditing && (
                  <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-card">
                    <p className="text-xs text-gray-500 mb-3 flex items-center gap-1.5 flex-wrap">
                      Committing will create a <span className="text-brand-600 font-semibold">new version</span> on branch
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-purple-700 font-semibold rounded-md border border-purple-200 text-[11px]">
                        <GitBranch className="h-3 w-3" />
                        {currentBranch}
                      </span>
                    </p>
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        placeholder="Describe your changes (e.g., 'Fixed typo in section 2')"
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        className="flex-1 px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition-all"
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) handleSaveVersion(); }}
                      />
                      <button
                        onClick={handleSaveVersion}
                        disabled={saving || !commitMessage.trim()}
                        className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-all text-sm whitespace-nowrap active:scale-[0.98] shadow-sm"
                      >
                        <Save className="h-4 w-4" />
                        {saving ? 'Saving...' : 'Commit New Version'}
                      </button>
                      <button
                        onClick={() => {
                          setIsEditing(false);
                          setEditContent(displayedVersion?.content || '');
                        }}
                        className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                        title="Cancel editing"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : activeTab === 'merge-requests' ? (
              <MergeRequestPanel
                documentId={id}
                branches={branches}
                currentBranch={currentBranch}
                isEditor={isEditor}
                isApprover={isApprover}
                onMerged={loadDocument}
              />
            ) : activeTab === 'comments' ? (
              <CommentsPanel documentId={id} displayedVersion={displayedVersion} />
            ) : (
              /* Audit Log Tab */
              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-card">
                <div className="p-3.5 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-900">Full Audit Trail</h3>
                  <button
                    onClick={loadAuditLog}
                    className="text-xs text-brand-600 hover:text-brand-800 font-medium transition-colors"
                  >
                    Refresh
                  </button>
                </div>
                {loadingAudit ? (
                  <div className="flex justify-center py-10">
                    <div className="animate-spin h-6 w-6 border-2 border-brand-200 border-t-brand-600 rounded-full" />
                  </div>
                ) : auditLogs.length === 0 ? (
                  <div className="text-center py-10 text-gray-400 text-sm">No audit entries yet.</div>
                ) : activeTab === 'merge-requests' ? (
              <MergeRequestPanel
                documentId={id}
                branches={branches}
                currentBranch={currentBranch}
                isEditor={isEditor}
                isApprover={isApprover}
                onMerged={loadDocument}
              />
            ) : activeTab === 'comments' ? (
              <CommentsPanel documentId={id} displayedVersion={displayedVersion} />
            ) : (
                  <div className="divide-y divide-gray-100">
                    {auditLogs.map((log) => (
                      <div key={log._id} className="flex items-start gap-4 px-4 py-3.5 hover:bg-gray-50/50 transition-colors">
                        <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-md flex-shrink-0 mt-0.5 ${getActionColor(log.action)}`}>
                          {log.action}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-600">
                            <span className="font-medium text-gray-900">{log.performedBy?.username || 'System'}</span>
                            {' '}·{' '}
                            {log.action === 'CREATE' && 'Created document'}
                            {log.action === 'EDIT' && 'Committed new version'}
                            {log.action === 'ROLLBACK' && 'Rolled back'}
                            {log.action === 'APPROVE' && 'Approved version'}
                            {log.action === 'ACCESS_CHANGE' && 'Changed access control'}
                            {log.action === 'BRANCH_CREATE' && `Created branch "${log.metadata?.branchName}"`}
                            {log.action === 'BRANCH_DELETE' && `Deleted branch "${log.metadata?.branchName}"`}
                            {log.action === 'MR_CREATE' && `Opened Merge Request #${log.metadata?.mrNumber} (${log.metadata?.sourceBranch} → ${log.metadata?.targetBranch})`}
                            {log.action === 'MR_REVIEW' && `Reviewed MR #${log.metadata?.mrNumber} (${log.metadata?.decision})`}
                            {log.action === 'MR_MERGE' && `Merged MR #${log.metadata?.mrNumber} (${log.metadata?.sourceBranch} → ${log.metadata?.targetBranch})`}
                            {log.action === 'MR_CLOSE' && `Closed MR #${log.metadata?.mrNumber}`}
                            {log.action === 'WORKFLOW_TRANSITION' && `Moved workflow from ${log.metadata?.fromStatus} to ${log.metadata?.toStatus}`}
                            {log.action === 'COMMENT_CREATE' && 'Posted a review comment'}
                            {log.metadata?.versionNumber && (
                              <span className="text-brand-600 ml-1 font-medium">v{log.metadata.versionNumber}</span>
                            )}
                          </p>
                        </div>
                        <span className="text-xs text-gray-400 flex-shrink-0 mt-0.5">{formatDate(log.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Rollback Confirmation Modal */}
      <ConfirmModal
        isOpen={showRollbackModal}
        title={`Rollback to v${displayedVersion?.versionNumber}?`}
        message={`This will create a NEW version with the content from v${displayedVersion?.versionNumber} (authored by ${displayedVersion?.author?.username}). The action is recorded in the audit log.`}
        confirmText={`Rollback to v${displayedVersion?.versionNumber}`}
        danger
        onConfirm={handleRollback}
        onCancel={() => setShowRollbackModal(false)}
      />

      {/* New Branch Modal */}
      <NewBranchModal
        isOpen={showBranchModal}
        onClose={() => setShowBranchModal(false)}
        onCreate={handleCreateBranch}
        baseVersionNumber={displayedVersion?.versionNumber || 1}
        loading={creatingBranch}
      />

      {/* Access Control & Settings Modal */}
      {showAccessModal && (
        <AccessControlModal
          document={currentDocument}
          onClose={() => setShowAccessModal(false)}
          onUpdated={loadDocument}
        />
      )}
    </div>
  );
}
