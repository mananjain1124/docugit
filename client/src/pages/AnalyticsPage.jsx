import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  BarChart3,
  FileText,
  GitBranch,
  GitPullRequest,
  MessageSquare,
  Globe,
  Activity,
  Tag,
  ShieldCheck,
  Clock,
} from 'lucide-react';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/documents/analytics');
        setData(res.data);
      } catch (err) {
        toast.error('Failed to load workspace analytics');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex justify-center py-24">
          <div className="animate-spin h-8 w-8 border-2 border-brand-200 border-t-brand-600 rounded-full" />
        </div>
      </div>
    );
  }

  const summary = data?.summary || {};
  const maxDayCount = Math.max(1, ...(data?.activityByDay || []).map((d) => d.count));
  const totalDocs = Math.max(1, summary.totalDocuments || 0);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 page-enter space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
            <BarChart3 className="h-6 w-6 text-brand-600" />
            Workspace Analytics
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Real-time metrics across document versions, branching, merge requests, approval workflows, and team activity.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">Documents</span>
              <FileText className="h-4 w-4 text-brand-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-2">{summary.totalDocuments || 0}</p>
            <p className="text-[11px] text-gray-400 mt-1">{summary.ownedCount || 0} owned by you</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">Versions & Branches</span>
              <GitBranch className="h-4 w-4 text-purple-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-2">{summary.totalVersions || 0}</p>
            <p className="text-[11px] text-gray-400 mt-1">Across {summary.totalBranches || 0} branches</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">Merge Requests</span>
              <GitPullRequest className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-2">{summary.mergedMergeRequests || 0}</p>
            <p className="text-[11px] text-gray-400 mt-1">
              Merged ({summary.openMergeRequests || 0} currently open)
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">Published & Reviews</span>
              <Globe className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-2">{summary.publishedCount || 0}</p>
            <p className="text-[11px] text-gray-400 mt-1 flex items-center gap-1">
              <MessageSquare className="h-3 w-3" /> {summary.totalComments || 0} comments logged
            </p>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 7-Day Activity Chart */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2 mb-5">
              <Activity className="h-4 w-4 text-brand-600" />
              7-Day Version & Collaboration Activity
            </h2>
            <div className="flex items-end gap-3 h-44 pt-4">
              {(data?.activityByDay || []).map((day) => {
                const heightPct = Math.round((day.count / maxDayCount) * 100);
                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[11px] font-bold text-gray-600">{day.count}</span>
                    <div className="w-full bg-gray-100 rounded-t-lg h-32 flex items-end overflow-hidden">
                      <div
                        style={{ height: `${Math.max(day.count > 0 ? 12 : 3, heightPct)}%` }}
                        className="w-full bg-brand-600 rounded-t-lg transition-all duration-500"
                      />
                    </div>
                    <span className="text-[11px] text-gray-500 font-medium">{day.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Workflow Stage Distribution */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2 mb-4">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Approval Lifecycle Distribution
            </h2>
            <div className="space-y-3">
              {Object.entries(data?.workflowBreakdown || {}).map(([stage, count]) => {
                const pct = Math.round((count / totalDocs) * 100);
                return (
                  <div key={stage}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-gray-700">{stage}</span>
                      <span className="text-gray-500 font-semibold">{count} ({pct}%)</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tags, Role Access & Recent Audit Stream */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Role Access + Tags */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-card space-y-5">
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-3">Your Role Footprint</h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {Object.entries(data?.roleBreakdown || {}).map(([role, count]) => (
                  <div key={role} className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                    <p className="text-lg font-bold text-gray-900">{count}</p>
                    <p className="text-gray-500 capitalize">{role}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5 mb-2.5">
                <Tag className="h-4 w-4 text-brand-600" />
                Top Document Tags
              </h3>
              {data?.topTags?.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {data.topTags.map((t) => (
                    <span
                      key={t.tag}
                      className="px-2.5 py-1 bg-brand-50 text-brand-700 border border-brand-200 rounded-lg text-xs font-medium"
                    >
                      #{t.tag} ({t.count})
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400">No tags added to documents yet.</p>
              )}
            </div>
          </div>

          {/* Recent Activity Feed */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-5 shadow-card">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 mb-4">
              <Clock className="h-4 w-4 text-brand-600" />
              Recent Audit Events
            </h3>
            {data?.recentActivity?.length ? (
              <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
                {data.recentActivity.map((item) => (
                  <div
                    key={item._id}
                    onClick={() => item.documentId?._id && navigate(`/document/${item.documentId._id}`)}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-gray-50 px-2 rounded-lg cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded font-semibold mr-2">
                        {item.action}
                      </span>
                      <span className="font-semibold text-gray-900">{item.performedBy?.username || 'System'}</span>
                      <span className="text-gray-500"> on </span>
                      <span className="font-medium text-brand-600">{item.documentId?.title || 'Document'}</span>
                    </div>
                    <span className="text-gray-400 flex-shrink-0">
                      {new Date(item.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 py-8 text-center">No recent audit events recorded.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
