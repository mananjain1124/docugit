import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  GitBranch,
  GitPullRequest,
  MessageSquare,
  Globe,
  ShieldCheck,
  Tag,
  Clock,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import LoadingState from '../components/LoadingState';
import { analyticsService } from '../services';
import { formatShortTime } from '../utils/format';
import toast from 'react-hot-toast';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const res = await analyticsService.getWorkspaceAnalytics();
        setData(res);
      } catch {
        toast.error('Failed to load workspace summary');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const summary = data?.summary || {};

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#36364A]">Workspace Summary</h1>
          <p className="text-sm text-[#9292A5] mt-0.5">
            Numerical overview across accessible documents, branches, merge requests, workflow stages, and activity.
          </p>
        </div>

        {loading ? (
          <LoadingState message="Loading workspace summary..." />
        ) : (
          <>
            {/* Simple Numerical KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#9292A5]">Total Documents</span>
                  <FileText className="h-4 w-4 text-[#403F5E]" />
                </div>
                <p className="text-2xl font-bold text-[#36364A] mt-2">{summary.totalDocuments || 0}</p>
                <p className="text-[11px] text-[#9292A5] mt-1">{summary.ownedCount || 0} owned by you</p>
              </div>

              <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#9292A5]">Versions &amp; Branches</span>
                  <GitBranch className="h-4 w-4 text-[#403F5E]" />
                </div>
                <p className="text-2xl font-bold text-[#36364A] mt-2">{summary.totalVersions || 0}</p>
                <p className="text-[11px] text-[#9292A5] mt-1">
                  Across {summary.totalBranches || 0} branches
                </p>
              </div>

              <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#9292A5]">Merge Requests</span>
                  <GitPullRequest className="h-4 w-4 text-[#403F5E]" />
                </div>
                <p className="text-2xl font-bold text-[#36364A] mt-2">
                  {summary.mergedMergeRequests || 0}
                </p>
                <p className="text-[11px] text-[#9292A5] mt-1">
                  Merged ({summary.openMergeRequests || 0} open)
                </p>
              </div>

              <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#9292A5]">Published &amp; Comments</span>
                  <Globe className="h-4 w-4 text-[#403F5E]" />
                </div>
                <p className="text-2xl font-bold text-[#36364A] mt-2">{summary.publishedCount || 0}</p>
                <p className="text-[11px] text-[#9292A5] mt-1 flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" /> {summary.totalComments || 0} comments
                </p>
              </div>
            </div>

            {/* Tables Row (Strictly No Charts) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Workflow Stage Table */}
              <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E3E3EA] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#403F5E]" />
                  <h2 className="text-sm font-bold text-[#36364A]">Workflow Stage Counts</h2>
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-[#E3E3EA]">
                    {Object.entries(data?.workflowBreakdown || {}).map(([stage, count]) => (
                      <tr key={stage}>
                        <td className="py-2.5 px-5 font-medium text-[#36364A]">{stage}</td>
                        <td className="py-2.5 px-5 text-right font-bold text-[#403F5E]">{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Merge Request Status Counts */}
              <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E3E3EA] flex items-center gap-2">
                  <GitPullRequest className="h-4 w-4 text-[#403F5E]" />
                  <h2 className="text-sm font-bold text-[#36364A]">Merge Request Counts</h2>
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-[#E3E3EA]">
                    {Object.entries(data?.mergeRequestsBreakdown || {}).map(([status, count]) => (
                      <tr key={status}>
                        <td className="py-2.5 px-5 font-medium text-[#36364A] capitalize">
                          {status.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 px-5 text-right font-bold text-[#403F5E]">{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 7-Day Activity Numerical Table */}
              <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E3E3EA] flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#403F5E]" />
                  <h2 className="text-sm font-bold text-[#36364A]">Last 7 Days Events</h2>
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-[#E3E3EA]">
                    {(data?.activityByDay || []).map((day) => (
                      <tr key={day.date}>
                        <td className="py-2.5 px-5 font-medium text-[#36364A]">
                          {day.label} <span className="text-[#9292A5]">({day.date})</span>
                        </td>
                        <td className="py-2.5 px-5 text-right font-bold text-[#403F5E]">{day.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Role Breakdown, Top Tags & Recent Audit Table */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-[#36364A] mb-3">Your Document Roles</h3>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {Object.entries(data?.roleBreakdown || {}).map(([role, count]) => (
                      <div key={role} className="p-3 bg-[#F0F0F5]/70 rounded-xl border border-[#E3E3EA]">
                        <p className="text-lg font-bold text-[#36364A]">{count}</p>
                        <p className="text-[#9292A5] capitalize">{role}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#36364A] flex items-center gap-1.5 mb-2.5">
                    <Tag className="h-4 w-4 text-[#403F5E]" />
                    Top Tags
                  </h3>
                  {data?.topTags?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {data.topTags.map((t) => (
                        <button
                          key={t.tag}
                          type="button"
                          onClick={() => navigate(`/documents?search=${encodeURIComponent(t.tag)}`)}
                          className="px-2.5 py-1 bg-[#E9E5FF] text-[#36364A] rounded-lg text-xs font-semibold hover:bg-[#D6CEFF]"
                        >
                          #{t.tag} ({t.count})
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#9292A5]">No tags used yet.</p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E3E3EA]">
                  <h3 className="text-sm font-bold text-[#36364A]">Recent Audit Log Summary</h3>
                </div>
                {data?.recentActivity?.length ? (
                  <div className="divide-y divide-[#E3E3EA] max-h-80 overflow-y-auto">
                    {data.recentActivity.map((item) => (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() =>
                          item.documentId?._id && navigate(`/document/${item.documentId._id}`)
                        }
                        className="w-full text-left px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-[#F0F0F5]/50"
                      >
                        <div className="min-w-0">
                          <span className="px-2 py-0.5 bg-[#E9E5FF] text-[#36364A] rounded font-semibold mr-2">
                            {item.action}
                          </span>
                          <span className="font-semibold text-[#36364A]">
                            {item.performedBy?.username || 'System'}
                          </span>
                          <span className="text-[#9292A5]"> on </span>
                          <span className="font-semibold text-[#403F5E]">
                            {item.documentId?.title || 'Document'}
                          </span>
                        </div>
                        <span className="text-[#9292A5] flex-shrink-0">
                          {formatShortTime(item.createdAt)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#9292A5] py-8 text-center">No audit events recorded.</p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
