import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GitBranch,
  History,
  GitPullRequest,
  ShieldCheck,
  MessageSquare,
  KeyRound,
  Activity,
  UserCog,
  Plus,
  Trash2,
  Check,
  X,
  Search,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import { WorkflowStatusBadge, MrStatusBadge } from '../components/StatusBadge';
import BranchDropdown from '../components/BranchDropdown';
import NewBranchModal from '../components/NewBranchModal';
import VersionTimeline from '../components/VersionTimeline';
import MergeRequestPanel from '../components/MergeRequestPanel';
import WorkflowBanner from '../components/WorkflowBanner';
import CommentsPanel from '../components/CommentsPanel';
import ConfirmModal from '../components/ConfirmModal';
import {
  documentService,
  branchService,
  versionService,
  mergeRequestService,
  accessControlService,
  analyticsService,
  authService,
} from '../services';
import { useAuth } from '../context/AuthContext';
import { getDocumentPermissions } from '../utils/permissions';
import { formatShortTime } from '../utils/format';
import { useDebounce } from '../hooks/useDebounce';
import toast from 'react-hot-toast';

function useDocumentPicker() {
  const [docs, setDocs] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [loadingDocs, setLoadingDocs] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoadingDocs(true);
      try {
        const list = await documentService.listMy();
        const arr = Array.isArray(list) ? list : [];
        setDocs(arr);
        if (arr.length > 0) setSelectedDocId(arr[0]._id);
      } catch {
        toast.error('Failed to load accessible documents');
      } finally {
        setLoadingDocs(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!selectedDocId) {
      setSelectedDoc(null);
      return;
    }
    documentService
      .getById(selectedDocId)
      .then((res) => setSelectedDoc(res.document))
      .catch(() => setSelectedDoc(null));
  }, [selectedDocId]);

  return { docs, selectedDocId, setSelectedDocId, selectedDoc, loadingDocs };
}

function DocumentSelectorBar({ docs, selectedDocId, onChange }) {
  const navigate = useNavigate();
  return (
    <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card flex items-center justify-between gap-3 flex-wrap">
      <div className="flex items-center gap-3 flex-1 min-w-[240px]">
        <label className="text-xs font-bold text-[#36364A] whitespace-nowrap">
          Active Document:
        </label>
        <select
          value={selectedDocId}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 max-w-md px-3 py-2 bg-[#F0F0F5] border border-[#E3E3EA] rounded-xl text-xs font-semibold text-[#36364A]"
        >
          {docs.map((d) => (
            <option key={d._id} value={d._id}>
              {d.title} ({d.workflowStatus || 'Draft'})
            </option>
          ))}
        </select>
      </div>
      {selectedDocId && (
        <button
          type="button"
          onClick={() => navigate(`/document/${selectedDocId}`)}
          className="px-3.5 py-2 bg-[#E9E5FF] hover:bg-[#D6CEFF] text-[#36364A] text-xs font-semibold rounded-xl"
        >
          Open Document Workspace
        </button>
      )}
    </div>
  );
}

/* ── Branches Workspace Page ──────────────────────────────────── */
export function BranchesWorkspacePage() {
  const { user } = useAuth();
  const { docs, selectedDocId, setSelectedDocId, selectedDoc, loadingDocs } = useDocumentPicker();
  const [branches, setBranches] = useState([]);
  const [versions, setVersions] = useState([]);
  const [activeBranch, setActiveBranch] = useState('main');
  const [loading, setLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState(null);

  const loadBranches = useCallback(async () => {
    if (!selectedDocId) return;
    setLoading(true);
    try {
      const [bList, vData] = await Promise.all([
        branchService.list(selectedDocId),
        versionService.listVersions(selectedDocId),
      ]);
      setBranches(Array.isArray(bList) ? bList : []);
      setVersions(vData?.versions || []);
    } catch {
      toast.error('Failed to load branches');
    } finally {
      setLoading(false);
    }
  }, [selectedDocId]);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  const perms = getDocumentPermissions(selectedDoc, user);

  const handleCreate = async (name, fromVersionId) => {
    try {
      await branchService.create(selectedDocId, { name, fromVersionId });
      toast.success(`Created branch "${name}"`);
      setShowCreate(false);
      await loadBranches();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create branch');
    }
  };

  const handleDelete = async () => {
    try {
      await branchService.remove(selectedDocId, branchToDelete);
      toast.success(`Deleted branch "${branchToDelete}"`);
      setBranchToDelete(null);
      await loadBranches();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete branch');
    }
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-[#403F5E]" />
            Branch Management
          </h1>
          <p className="text-sm text-[#9292A5]">
            Inspect, create, and manage isolated feature branches for your documents.
          </p>
        </div>

        {loadingDocs ? (
          <LoadingState />
        ) : docs.length === 0 ? (
          <EmptyState icon={GitBranch} title="No documents found" description="Create a document first." />
        ) : (
          <>
            <DocumentSelectorBar docs={docs} selectedDocId={selectedDocId} onChange={setSelectedDocId} />

            <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E3E3EA] flex items-center justify-between flex-wrap gap-3">
                <BranchDropdown
                  branches={branches}
                  currentBranch={activeBranch}
                  onSelectBranch={setActiveBranch}
                  onCreateBranchClick={() => setShowCreate(true)}
                  isEditor={perms.isEditor}
                />
                {perms.isEditor && (
                  <button
                    type="button"
                    onClick={() => setShowCreate(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#403F5E] text-white text-xs font-semibold rounded-xl"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Branch
                  </button>
                )}
              </div>

              {loading ? (
                <LoadingState />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E3E3EA] bg-[#F0F0F5]/60 text-[11px] font-bold uppercase tracking-wider text-[#9292A5]">
                        <th className="py-3 px-4">Branch Name</th>
                        <th className="py-3 px-4">Base</th>
                        <th className="py-3 px-4">HEAD</th>
                        <th className="py-3 px-4">Created By</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E3EA] text-xs">
                      {branches.map((b) => (
                        <tr key={b._id}>
                          <td className="py-3 px-4 font-mono font-semibold text-[#36364A]">
                            {b.name}
                            {b.isDefault && (
                              <span className="ml-2 px-1.5 py-0.5 text-[10px] font-sans bg-[#403F5E] text-white rounded">
                                default
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#9292A5]">
                            v{b.baseVersionId?.versionNumber || '—'}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#403F5E] font-semibold">
                            v{b.headVersionId?.versionNumber || '—'}
                          </td>
                          <td className="py-3 px-4 text-[#9292A5]">{b.createdBy?.username || 'System'}</td>
                          <td className="py-3 px-4 text-right">
                            {perms.isEditor && !b.isDefault && (
                              <button
                                type="button"
                                onClick={() => setBranchToDelete(b.name)}
                                className="p-1.5 border border-[#E3E3EA] rounded-lg text-[#9292A5] hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <NewBranchModal
              isOpen={showCreate}
              onClose={() => setShowCreate(false)}
              onCreate={handleCreate}
              versions={versions}
            />

            <ConfirmModal
              isOpen={Boolean(branchToDelete)}
              title={`Delete branch "${branchToDelete}"?`}
              message="Default branches cannot be deleted. Feature branch pointers will be removed."
              confirmText="Delete Branch"
              danger
              onConfirm={handleDelete}
              onCancel={() => setBranchToDelete(null)}
            />
          </>
        )}
      </div>
    </AppLayout>
  );
}

/* ── Version History Workspace Page ───────────────────────────── */
export function VersionsWorkspacePage() {
  const navigate = useNavigate();
  const { docs, selectedDocId, setSelectedDocId, loadingDocs } = useDocumentPicker();
  const [versions, setVersions] = useState([]);
  const [branches, setBranches] = useState([]);
  const [branchFilter, setBranchFilter] = useState('');
  const [compareSelection, setCompareSelection] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedDocId) return;
    setLoading(true);
    Promise.all([
      versionService.listVersions(selectedDocId, 1, branchFilter || null),
      branchService.list(selectedDocId),
    ])
      .then(([vData, bList]) => {
        setVersions(vData?.versions || []);
        setBranches(Array.isArray(bList) ? bList : []);
      })
      .catch(() => toast.error('Failed to fetch version history'))
      .finally(() => setLoading(false));
  }, [selectedDocId, branchFilter]);

  const handleCompareToggle = (vId) => {
    setCompareSelection((prev) => {
      if (prev.includes(vId)) return prev.filter((x) => x !== vId);
      if (prev.length >= 2) return [prev[1], vId];
      return [...prev, vId];
    });
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
            <History className="h-5 w-5 text-[#403F5E]" />
            Version History &amp; Diff
          </h1>
          <p className="text-sm text-[#9292A5]">
            Inspect commit history by branch and select any two snapshots to compare line differences.
          </p>
        </div>

        {loadingDocs ? (
          <LoadingState />
        ) : docs.length === 0 ? (
          <EmptyState icon={History} title="No documents found" />
        ) : (
          <>
            <DocumentSelectorBar docs={docs} selectedDocId={selectedDocId} onChange={setSelectedDocId} />

            <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#9292A5]">Filter by Branch:</span>
                <select
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="px-3 py-1.5 bg-[#F0F0F5] border border-[#E3E3EA] rounded-xl text-xs font-semibold text-[#36364A]"
                >
                  <option value="">All Branches</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {compareSelection.length === 2 && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/diff?version1=${compareSelection[0]}&version2=${compareSelection[1]}&docId=${selectedDocId}`
                    )
                  }
                  className="px-4 py-2 bg-[#403F5E] text-white text-xs font-semibold rounded-xl"
                >
                  Compare 2 Selected Versions
                </button>
              )}
            </div>

            <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card">
              {loading ? (
                <LoadingState />
              ) : (
                <VersionTimeline
                  versions={versions}
                  onSelect={() => navigate(`/document/${selectedDocId}`)}
                  onCompareSelect={handleCompareToggle}
                  compareSelection={compareSelection}
                />
              )}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

/* ── Merge Requests Workspace Page ────────────────────────────── */
export function MergeRequestsWorkspacePage() {
  const { user } = useAuth();
  const { docs, selectedDocId, setSelectedDocId, selectedDoc, loadingDocs } = useDocumentPicker();
  const [branches, setBranches] = useState([]);

  useEffect(() => {
    if (!selectedDocId) return;
    branchService.list(selectedDocId).then((b) => setBranches(Array.isArray(b) ? b : [])).catch(() => {});
  }, [selectedDocId]);

  const perms = getDocumentPermissions(selectedDoc, user);

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
            <GitPullRequest className="h-5 w-5 text-[#403F5E]" />
            Merge Requests &amp; Conflict Resolution
          </h1>
          <p className="text-sm text-[#9292A5]">
            Review proposed branch merges, run 3-way conflict detection, and complete merges cleanly.
          </p>
        </div>

        {loadingDocs ? (
          <LoadingState />
        ) : docs.length === 0 ? (
          <EmptyState icon={GitPullRequest} title="No documents found" />
        ) : (
          <>
            <DocumentSelectorBar docs={docs} selectedDocId={selectedDocId} onChange={setSelectedDocId} />
            <MergeRequestPanel
              documentId={selectedDocId}
              branches={branches}
              currentBranch="main"
              isEditor={perms.isEditor}
              isApprover={perms.isApprover}
            />
          </>
        )}
      </div>
    </AppLayout>
  );
}

/* ── Approvals Workspace Page ─────────────────────────────────── */
export function ApprovalsWorkspacePage() {
  const navigate = useNavigate();
  const [docs, setDocs] = useState([]);
  const [stageFilter, setStageFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await documentService.listMy({ status: stageFilter });
      setDocs(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load approval documents');
    } finally {
      setLoading(false);
    }
  }, [stageFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#403F5E]" />
              Review &amp; Approvals Queue
            </h1>
            <p className="text-sm text-[#9292A5]">
              Track approval stages from Draft to Published and execute authorized transitions.
            </p>
          </div>
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs font-semibold text-[#36364A]"
          >
            <option value="all">All Stages</option>
            <option value="Draft">Draft</option>
            <option value="Submitted">Submitted</option>
            <option value="Under Review">Under Review</option>
            <option value="Revision Required">Revision Required</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Published">Published</option>
          </select>
        </div>

        {loading ? (
          <LoadingState />
        ) : docs.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="No documents in this stage" />
        ) : (
          <div className="space-y-4">
            {docs.map((doc) => (
              <div key={doc._id} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => navigate(`/document/${doc._id}`)}
                    className="text-sm font-bold text-[#36364A] hover:text-[#403F5E] hover:underline"
                  >
                    {doc.title}
                  </button>
                  <span className="text-xs text-[#9292A5]">Owner: {doc.owner}</span>
                </div>
                <WorkflowBanner documentId={doc._id} onTransitioned={load} />
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

/* ── Comments Workspace Page ──────────────────────────────────── */
export function CommentsWorkspacePage() {
  const { docs, selectedDocId, setSelectedDocId, loadingDocs } = useDocumentPicker();

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[#403F5E]" />
            Comments &amp; Discussions
          </h1>
          <p className="text-sm text-[#9292A5]">
            Post general or line-referenced comments and resolve review threads.
          </p>
        </div>

        {loadingDocs ? (
          <LoadingState />
        ) : docs.length === 0 ? (
          <EmptyState icon={MessageSquare} title="No documents found" />
        ) : (
          <>
            <DocumentSelectorBar docs={docs} selectedDocId={selectedDocId} onChange={setSelectedDocId} />
            <CommentsPanel documentId={selectedDocId} />
          </>
        )}
      </div>
    </AppLayout>
  );
}

/* ── Access Requests Management Page ──────────────────────────── */
export function AccessRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await accessControlService.getPendingRequests();
      setRequests(Array.isArray(list) ? list : []);
    } catch {
      toast.error('Failed to load access requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (id, action) => {
    setActing(true);
    try {
      if (action === 'approve') {
        await accessControlService.approveRequest(id);
        toast.success('Access request approved');
      } else {
        await accessControlService.rejectRequest(id);
        toast.success('Access request rejected');
      }
      setRequests((prev) => prev.filter((r) => r._id !== id));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Action failed');
    } finally {
      setActing(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#403F5E]" />
            Access Requests
          </h1>
          <p className="text-sm text-[#9292A5]">
            Review and approve/reject pending access requests for documents you own.
          </p>
        </div>

        {loading ? (
          <LoadingState />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={KeyRound}
            title="No pending access requests"
            description="When collaborators request access to your public documents, they will appear here."
          />
        ) : (
          <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E3E3EA] bg-[#F0F0F5]/60 text-[11px] font-bold uppercase tracking-wider text-[#9292A5]">
                  <th className="py-3 px-4">Requester</th>
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Requested Role</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E3EA]">
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td className="py-3 px-4 font-semibold text-[#36364A]">
                      {r.userId?.username} <span className="text-[#9292A5]">({r.userId?.email})</span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#403F5E]">{r.documentId?.title}</td>
                    <td className="py-3 px-4 capitalize font-semibold">{r.requestedRole}</td>
                    <td className="py-3 px-4 text-[#9292A5]">{formatShortTime(r.createdAt)}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => handleAction(r._id, 'approve')}
                          className="px-3 py-1 bg-[#403F5E] text-white font-semibold rounded-lg flex items-center gap-1"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={acting}
                          onClick={() => handleAction(r._id, 'reject')}
                          className="px-3 py-1 border border-[#E3E3EA] text-[#36364A] hover:bg-red-50 hover:text-red-600 font-semibold rounded-lg flex items-center gap-1"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

/* ── Activity History Page ────────────────────────────────────── */
export function ActivityHistoryPage() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsService
      .getWorkspaceAnalytics()
      .then((res) => setLogs(res.recentActivity || []))
      .catch(() => toast.error('Failed to load activity history'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#403F5E]" />
            Activity &amp; Audit History
          </h1>
          <p className="text-sm text-[#9292A5]">
            Chronological audit stream across all documents you have permission to view.
          </p>
        </div>

        {loading ? (
          <LoadingState />
        ) : logs.length === 0 ? (
          <EmptyState icon={Activity} title="No audit activity recorded" />
        ) : (
          <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card divide-y divide-[#E3E3EA]">
            {logs.map((item) => (
              <button
                key={item._id}
                type="button"
                onClick={() =>
                  item.documentId?._id && navigate(`/document/${item.documentId._id}`)
                }
                className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-[#F0F0F5]/50"
              >
                <div className="min-w-0">
                  <span className="px-2 py-0.5 bg-[#E9E5FF] text-[#36364A] rounded font-semibold mr-2">
                    {item.action}
                  </span>
                  <span className="font-semibold text-[#36364A]">
                    {item.performedBy?.username || 'System'}
                  </span>
                  <span className="text-[#9292A5]"> • </span>
                  <span className="font-semibold text-[#403F5E]">
                    {item.documentId?.title || 'Document'}
                  </span>
                </div>
                <span className="text-[#9292A5] flex-shrink-0">{formatShortTime(item.createdAt)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

/* ── Admin User Directory Page ────────────────────────────────── */
export function UsersDirectoryPage() {
  const [q, setQ] = useState('');
  const debouncedQ = useDebounce(q, 250);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    authService
      .searchUsers(debouncedQ)
      .then((list) => setUsers(Array.isArray(list) ? list : []))
      .catch(() => toast.error('Failed to load users'))
      .finally(() => setLoading(false));
  }, [debouncedQ]);

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
            <UserCog className="h-5 w-5 text-[#403F5E]" />
            User Directory
          </h1>
          <p className="text-sm text-[#9292A5]">
            Search registered workspace accounts via <span className="font-mono">/api/auth/users</span>.
          </p>
        </div>

        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9292A5]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter users by username or email..."
              className="w-full pl-9 pr-3 py-2 bg-[#F0F0F5] border border-[#E3E3EA] rounded-xl text-xs text-[#36364A] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : (
          <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E3E3EA] bg-[#F0F0F5]/60 text-[11px] font-bold uppercase tracking-wider text-[#9292A5]">
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Default Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E3EA]">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-3 px-4 font-semibold text-[#36364A]">{u.username}</td>
                    <td className="py-3 px-4 text-[#9292A5]">{u.email}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 bg-[#E9E5FF] text-[#36364A] rounded-full font-semibold capitalize">
                        {u.role}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
