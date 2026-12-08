import { useState, useEffect, useCallback } from 'react';
import { Globe, Search, Filter } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { documentService } from '../services';
import DocumentCard from '../components/DocumentCard';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import { useDebounce } from '../hooks/useDebounce';
import toast from 'react-hot-toast';

export default function ExplorePage() {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('recent');

  const debouncedSearch = useDebounce(searchQuery, 250);

  const fetchPublic = useCallback(async () => {
    setLoading(true);
    try {
      const data = await documentService.listPublic({
        search: debouncedSearch,
        status: statusFilter,
      });
      setDocs(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load public documents');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    fetchPublic();
  }, [fetchPublic]);

  const sortedDocs = [...docs].sort((a, b) => {
    if (sortBy === 'contributors') {
      return (b.contributorsCount || 0) - (a.contributorsCount || 0);
    }
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
            <Globe className="h-5 w-5 text-[#403F5E]" />
            Explore Public Documents
          </h1>
          <p className="text-sm text-[#9292A5] mt-0.5">
            Read publicly shared documents and request editor or reviewer access from document owners.
          </p>
        </div>

        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9292A5]" />
            <input
              type="text"
              placeholder="Search public documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
            <option value="Approved">Approved</option>
            <option value="Published">Published</option>
          </select>

          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#9292A5]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 bg-white border border-[#E3E3EA] rounded-xl text-xs font-medium text-[#36364A]"
            >
              <option value="recent">Most Recent</option>
              <option value="contributors">Most Contributors</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading public documents..." />
        ) : sortedDocs.length === 0 ? (
          <EmptyState
            icon={Globe}
            title="No public documents found"
            description="No public documents matched your search criteria."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedDocs.map((doc) => (
              <DocumentCard key={doc._id} doc={doc} isExplore />
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
