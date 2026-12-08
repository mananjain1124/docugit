import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  FolderCheck,
  Clock,
  GitPullRequest,
  Users,
  Upload,
  Plus,
  GitBranch,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Activity,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { documentService, analyticsService, accessControlService } from '../services';
import { WorkflowStatusBadge } from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import { formatDate, formatShortTime } from '../utils/format';
import toast from 'react-hot-toast';

const ACTION_LABELS = {
  CREATE: 'Document created',
  EDIT: 'New version committed',
  ROLLBACK: 'Version rolled back',
  APPROVE: 'Version approved',
  ACCESS_CHANGE: 'Permissions updated',
  BRANCH_CREATE: 'Branch created',
  BRANCH_DELETE: 'Branch deleted',
  MR_CREATE: 'Merge request submitted',
  MR_REVIEW: 'Merge request reviewed',
  MR_MERGE: 'Merge request merged',
  MR_CLOSE: 'Merge request closed',
  WORKFLOW_TRANSITION: 'Workflow stage updated',
  COMMENT_CREATE: 'Comment added',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [docs, setDocs] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [pendingAccessRequests, setPendingAccessRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [docsData, analyticsData, requestsData] = await Promise.all([
        documentService.listMy(),
        analyticsService.getWorkspaceAnalytics().catch(() => null),
        accessControlService.getPendingRequests().catch(() => []),
      ]);
      setDocs(Array.isArray(docsData) ? docsData : []);
      setAnalytics(analyticsData);
      setPendingAccessRequests(Array.isArray(requestsData) ? requestsData : []);
    } catch (err) {
      toast.error('Failed to load workspace overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const userId = String(user?.id || user?._id || '');
  const ownedDocs = docs.filter(
    (d) => String(d.createdBy?._id || d.createdBy || '') === userId
  );
  const sharedDocs = docs.filter(
    (d) => String(d.createdBy?._id || d.createdBy || '') !== userId
  );
  const pendingApprovalDocs = docs.filter((d) =>
    ['Submitted', 'Under Review', 'Revision Required'].includes(d.workflowStatus)
  );

  const summary = analytics?.summary || {};
  const recentDocs = docs.slice(0, 6);
  const recentActivity = (analytics?.recentActivity || []).slice(0, 8);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const stats = [
    {
      label: 'Total Documents',
      value: summary.totalDocuments ?? docs.length,
      icon: FileText,
    },
    {
      label: 'My Documents',
      value: ownedDocs.length,
      icon: FolderCheck,
    },
    {
      label: 'Pending Approvals',
      value: pendingApprovalDocs.length,
      icon: Clock,
    },
    {
      label: 'Active Merge Requests',
      value: summary.openMergeRequests ?? 0,
      icon: GitPullRequest,
    },
    {
      label: 'Shared Documents',
      value: sharedDocs.length,
      icon: Users,
    },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* A. Welcome Header */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-6 shadow-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#9292A5] uppercase tracking-wider">
              {todayFormatted}
            </p>
            <h1 className="text-2xl font-bold text-[#36364A] mt-1">
              Welcome back, {user?.username || 'User'}
            </h1>
            <p className="text-sm text-[#9292A5] mt-1">
              Manage version-controlled documents, branches, merge requests, and review workflows.
            </p>
          </div>
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => navigate('/documents/new?mode=upload')}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A] text-xs font-semibold rounded-xl transition-colors"
            >
              <Upload className="h-4 w-4 text-[#403F5E]" />
              Quick Upload
            </button>
            <button
              type="button"
              onClick={() => navigate('/documents/new')}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#403F5E] hover:bg-[#36354F] text-white text-xs font-semibold rounded-xl transition-colors"
            >
              <Plus className="h-4 w-4" />
              New Document
            </button>
          </div>
        </div>

        {/* B. Simple Numerical Statistics Cards (No Charts or Graphs) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-medium text-[#9292A5]">{stat.label}</p>
                  <p className="text-2xl font-bold text-[#36364A] mt-1">
                    {loading ? '—' : stat.value}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#E9E5FF] flex items-center justify-center flex-shrink-0">
                  <Icon className="h-5 w-5 text-[#403F5E]" />
                </div>
              </div>
            );
          })}
        </div>

        {/* E. Quick Actions Bar */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9292A5]">
              Quick Actions
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/documents/new')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F0F0F5] hover:bg-[#E9E5FF] text-[#36364A] transition-colors flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5 text-[#403F5E]" />
                Create Document
              </button>
              <button
                type="button"
                onClick={() => navigate('/documents/new?mode=upload')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F0F0F5] hover:bg-[#E9E5FF] text-[#36364A] transition-colors flex items-center gap-1.5"
              >
                <Upload className="h-3.5 w-3.5 text-[#403F5E]" />
                Upload Document
              </button>
              <button
                type="button"
                onClick={() => navigate('/documents')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F0F0F5] hover:bg-[#E9E5FF] text-[#36364A] transition-colors flex items-center gap-1.5"
              >
                <FileText className="h-3.5 w-3.5 text-[#403F5E]" />
                View Documents
              </button>
              <button
                type="button"
                onClick={() => navigate('/branches')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F0F0F5] hover:bg-[#E9E5FF] text-[#36364A] transition-colors flex items-center gap-1.5"
              >
                <GitBranch className="h-3.5 w-3.5 text-[#403F5E]" />
                Create Branch
              </button>
              <button
                type="button"
                onClick={() => navigate('/merge-requests')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F0F0F5] hover:bg-[#E9E5FF] text-[#36364A] transition-colors flex items-center gap-1.5"
              >
                <GitPullRequest className="h-3.5 w-3.5 text-[#403F5E]" />
                Review Merge Requests
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading workspace data..." />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* C. Recent Documents Table */}
            <div className="xl:col-span-2 bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E3E3EA] flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#36364A]">Recent Documents</h2>
                <button
                  type="button"
                  onClick={() => navigate('/documents')}
                  className="text-xs font-semibold text-[#403F5E] hover:underline flex items-center gap-1"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {recentDocs.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#9292A5]">
                  No documents found yet. Create or upload your first document.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E3E3EA] bg-[#F0F0F5]/60 text-[11px] font-bold uppercase tracking-wider text-[#9292A5]">
                        <th className="py-3 px-4">Document Name</th>
                        <th className="py-3 px-4">Owner</th>
                        <th className="py-3 px-4">Last Modified</th>
                        <th className="py-3 px-4">Version</th>
                        <th className="py-3 px-4">Workflow Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E3EA] text-xs">
                      {recentDocs.map((doc) => (
                        <tr key={doc._id} className="hover:bg-[#F0F0F5]/40 transition-colors">
                          <td className="py-3 px-4 font-semibold text-[#36364A] max-w-[200px] truncate">
                            {doc.title}
                          </td>
                          <td className="py-3 px-4 text-[#9292A5]">{doc.owner}</td>
                          <td className="py-3 px-4 text-[#9292A5] whitespace-nowrap">
                            {formatDate(doc.updatedAt, false)}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-[#403F5E]">
                            v{doc.currentVersionId?.versionNumber || 1}
                          </td>
                          <td className="py-3 px-4">
                            <WorkflowStatusBadge status={doc.workflowStatus} />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/document/${doc._id}`)}
                              className="px-3 py-1 bg-[#E9E5FF] hover:bg-[#D6CEFF] text-[#36364A] font-semibold rounded-lg transition-colors"
                            >
                              Open
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Right Column: F. Pending Tasks + D. Recent Activity */}
            <div className="space-y-6">
              {/* Pending Tasks */}
              <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E3E3EA] flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#403F5E]" />
                    Pending Tasks
                  </h2>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E9E5FF] text-[#403F5E]">
                    {pendingApprovalDocs.length + pendingAccessRequests.length}
                  </span>
                </div>

                <div className="divide-y divide-[#E3E3EA] max-h-60 overflow-y-auto">
                  {pendingAccessRequests.length === 0 && pendingApprovalDocs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#9292A5]">
                      No pending approvals or access requests.
                    </div>
                  ) : (
                    <>
                      {pendingAccessRequests.map((req) => (
                        <button
                          key={req._id}
                          type="button"
                          onClick={() => navigate('/access-requests')}
                          className="w-full text-left p-3.5 hover:bg-[#F0F0F5]/60 flex items-start gap-2.5 transition-colors"
                        >
                          <KeyRound className="h-4 w-4 text-[#403F5E] mt-0.5 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#36364A] truncate">
                              Access request from {req.userId?.username}
                            </p>
                            <p className="text-[11px] text-[#9292A5] truncate">
                              {req.requestedRole} access on {req.documentId?.title}
                            </p>
                          </div>
                        </button>
                      ))}

                      {pendingApprovalDocs.slice(0, 5).map((doc) => (
                        <button
                          key={doc._id}
                          type="button"
                          onClick={() => navigate(`/document/${doc._id}`)}
                          className="w-full text-left p-3.5 hover:bg-[#F0F0F5]/60 flex items-center justify-between gap-2 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#36364A] truncate">
                              {doc.title}
                            </p>
                            <p className="text-[11px] text-[#9292A5]">
                              Owner: {doc.owner}
                            </p>
                          </div>
                          <WorkflowStatusBadge status={doc.workflowStatus} />
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E3E3EA] flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#403F5E]" />
                    Recent Activity
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('/activity')}
                    className="text-xs font-semibold text-[#403F5E] hover:underline"
                  >
                    Full log
                  </button>
                </div>

                {recentActivity.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#9292A5]">
                    No activity recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E3E3EA] max-h-72 overflow-y-auto">
                    {recentActivity.map((item) => (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() =>
                          item.documentId?._id && navigate(`/document/${item.documentId._id}`)
                        }
                        className="w-full text-left p-3.5 hover:bg-[#F0F0F5]/60 transition-colors block"
                      >
                        <p className="text-xs text-[#36364A]">
                          <span className="font-semibold">
                            {ACTION_LABELS[item.action] || item.action}
                          </span>{' '}
                          on{' '}
                          <span className="font-semibold text-[#403F5E]">
                            {item.documentId?.title || 'Document'}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#9292A5] mt-0.5">
                          by {item.performedBy?.username || 'System'} •{' '}
                          {formatShortTime(item.createdAt)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
