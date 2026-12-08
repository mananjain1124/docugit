import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FileText,
  Search,
  LayoutGrid,
  List,
  Plus,
  Upload,
  Download,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { documentService, versionService } from '../services';
import DocumentCard from '../components/DocumentCard';
import { WorkflowStatusBadge } from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import { formatDate, downloadTextFile } from '../utils/format';
import { useDebounce } from '../hooks/useDebounce';
import toast from 'react-hot-toast';

const PAGE_SIZE = 9;

export default function DocumentsPage({ sharedOnly = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updatedAt'); // 'updatedAt' | 'title' | 'versions'
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 250);

  useEffect(() => {
    const paramSearch = searchParams.get('search');
    if (paramSearch !== null) setSearch(paramSearch);
  }, [searchParams]);

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await documentService.listMy({
        search: debouncedSearch,
        status: statusFilter,
        role: roleFilter,
        tag: tagFilter,
      });
      setDocs(Array.isArray(data) ? data : []);
      setPage(1);
    } catch {
      toast.error('Failed to load documents');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, roleFilter, tagFilter]);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const userId = String(user?.id || user?._id || '');
  const scopedDocs = sharedOnly
    ? docs.filter((d) => String(d.createdBy?._id || d.createdBy || '') !== userId)
    : docs;

  const allTags = Array.from(new Set(docs.flatMap((d) => d.tags || []))).sort();

  const sortedDocs = [...scopedDocs].sort((a, b) => {
    if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
    if (sortBy === 'versions') return (b.versions?.length || 0) - (a.versions?.length || 0);
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });

  const totalPages = Math.max(1, Math.ceil(sortedDocs.length / PAGE_SIZE));
  const paginatedDocs = sortedDocs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleDownload = async (doc, e) => {
    e.stopPropagation();
    const versionId = doc.currentVersionId?._id || doc.currentVersionId;
    if (!versionId) {
      toast.error('No content available to download');
      return;
    }
    try {
      const data = await versionService.getVersion(versionId);
      downloadTextFile(doc.title, data.version?.content || '');
      toast.success(`Downloaded ${doc.title}`);
    } catch {
      toast.error('Failed to download document content');
    }
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#36364A]">
              {sharedOnly ? 'Shared Documents' : 'My Documents'}
            </h1>
            <p className="text-sm text-[#9292A5] mt-0.5">
              {sharedOnly
                ? 'Documents shared with you as an Editor, Approver, or Viewer.'
                : 'Browse, filter, download, and manage all version-controlled documents.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/documents/new?mode=upload')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A] text-xs font-semibold rounded-xl"
            >
              <Upload className="h-4 w-4 text-[#403F5E]" />
              Upload
            </button>
            <button
              type="button"
              onClick={() => navigate('/documents/new')}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#403F5E] hover:bg-[#36354F] text-white text-xs font-semibold rounded-xl"
            >
              <Plus className="h-4 w-4" />
              Create Document
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9292A5]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, tags, description..."
              className="w-full pl-9 pr-3 py-2 bg-[#F0F0F5] border border-[#E3E3EA] rounded-xl text-xs text-[#36364A] placeholder-[#9292A5] focus:bg-white focus:border-[#A69AEF] focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs font-medium text-[#36364A]"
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

          {!sharedOnly && (
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs font-medium text-[#36364A]"
            >
              <option value="all">All Roles</option>
              <option value="owner">Owner</option>
              <option value="editor">Editor</option>
              <option value="approver">Approver</option>
              <option value="viewer">Viewer</option>
            </select>
          )}

          {allTags.length > 0 && (
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs font-medium text-[#36364A]"
            >
              <option value="all">All Tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs font-medium text-[#36364A]"
          >
            <option value="updatedAt">Sort: Last Modified</option>
            <option value="title">Sort: Title (A–Z)</option>
            <option value="versions">Sort: Most Versions</option>
          </select>

          <div className="flex items-center gap-1 bg-[#F0F0F5] p-1 rounded-xl border border-[#E3E3EA]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg ${
                viewMode === 'table' ? 'bg-white text-[#36364A] shadow-card' : 'text-[#9292A5]'
              }`}
              title="Table View"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg ${
                viewMode === 'grid' ? 'bg-white text-[#36364A] shadow-card' : 'text-[#9292A5]'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* List Content */}
        {loading ? (
          <LoadingState message="Loading documents..." />
        ) : paginatedDocs.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No matching documents"
            description="Try adjusting your search or filter selections, or create a new document."
            action={
              !sharedOnly && (
                <button
                  type="button"
                  onClick={() => navigate('/documents/new')}
                  className="px-4 py-2 bg-[#403F5E] text-white text-xs font-semibold rounded-xl"
                >
                  Create Document
                </button>
              )
            }
          />
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedDocs.map((doc) => (
              <DocumentCard key={doc._id} doc={doc} />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-[#E3E3EA] rounded-2xl shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E3E3EA] bg-[#F0F0F5]/60 text-[11px] font-bold uppercase tracking-wider text-[#9292A5]">
                    <th className="py-3 px-4">Document</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Tags</th>
                    <th className="py-3 px-4">Modified</th>
                    <th className="py-3 px-4">Version</th>
                    <th className="py-3 px-4">Workflow Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E3EA] text-xs">
                  {paginatedDocs.map((doc) => (
                    <tr
                      key={doc._id}
                      onClick={() => navigate(`/document/${doc._id}`)}
                      className="hover:bg-[#F0F0F5]/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#36364A]">{doc.title}</p>
                        {doc.description && (
                          <p className="text-[11px] text-[#9292A5] truncate max-w-xs">
                            {doc.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#9292A5]">{doc.owner}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {(doc.tags || []).slice(0, 2).map((t) => (
                            <span
                              key={t}
                              className="px-1.5 py-0.5 bg-[#F0F0F5] border border-[#E3E3EA] rounded text-[10px] text-[#36364A]"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#9292A5] whitespace-nowrap">
                        {formatDate(doc.updatedAt, false)}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-[#403F5E]">
                        v{doc.currentVersionId?.versionNumber || 1} ({doc.versions?.length || 1})
                      </td>
                      <td className="py-3 px-4">
                        <WorkflowStatusBadge status={doc.workflowStatus} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => handleDownload(doc, e)}
                            className="p-1.5 rounded-lg border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A]"
                            title="Download extracted text"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/document/${doc._id}`);
                            }}
                            className="px-3 py-1 bg-[#E9E5FF] hover:bg-[#D6CEFF] text-[#36364A] font-semibold rounded-lg"
                          >
                            Open
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between bg-white border border-[#E3E3EA] rounded-2xl px-4 py-3 text-xs">
            <span className="text-[#9292A5]">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, sortedDocs.length)} of{' '}
              {sortedDocs.length} documents
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-[#E3E3EA] disabled:opacity-40 hover:bg-[#F0F0F5]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-semibold text-[#36364A]">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-[#E3E3EA] disabled:opacity-40 hover:bg-[#F0F0F5]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
