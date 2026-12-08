import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, GitCompare, User, Clock } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import DiffViewer from '../components/DiffViewer';
import LoadingState from '../components/LoadingState';
import { versionService } from '../services';
import { formatShortTime } from '../utils/format';
import toast from 'react-hot-toast';

export default function DiffPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const version1 = searchParams.get('version1');
  const version2 = searchParams.get('version2');
  const docId = searchParams.get('docId');

  const [diffData, setDiffData] = useState(null);
  const [v1Info, setV1Info] = useState(null);
  const [v2Info, setV2Info] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!version1 || !version2) {
      toast.error('Two version IDs are required for comparison');
      navigate(-1);
      return;
    }

    const fetchDiff = async () => {
      setLoading(true);
      try {
        const res = await versionService.getDiff(version1, version2);
        setDiffData(res.diff);
        setV1Info(res.version1);
        setV2Info(res.version2);
      } catch (err) {
        toast.error(err.response?.data?.error || 'Failed to load diff');
      } finally {
        setLoading(false);
      }
    };

    fetchDiff();
  }, [version1, version2, navigate]);

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (docId ? navigate(`/document/${docId}`) : navigate(-1))}
            className="p-2 bg-white border border-[#E3E3EA] hover:bg-[#F0F0F5] rounded-xl text-[#36364A]"
            title="Back to Document"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-[#36364A] flex items-center gap-2">
              <GitCompare className="h-5 w-5 text-[#403F5E]" />
              Version Diff Comparison
            </h1>
            <p className="text-xs text-[#9292A5]">
              Comparing line additions, deletions, and unchanged lines between selected snapshots.
            </p>
          </div>
        </div>

        {loading ? (
          <LoadingState message="Calculating diff..." />
        ) : (
          <>
            {v1Info && v2Info && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-white border border-[#E3E3EA] border-l-4 border-l-red-500 rounded-2xl shadow-card">
                  <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
                    <span>v{v1Info.versionNumber}</span>
                    <span className="text-[10px] px-2 py-0.5 bg-red-50 rounded-md uppercase">Base / Old</span>
                  </div>
                  <p className="text-xs text-[#36364A] font-medium truncate mt-1">{v1Info.message}</p>
                  <div className="flex items-center gap-4 text-[11px] text-[#9292A5] mt-2">
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" /> {v1Info.author?.username || 'Unknown'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {formatShortTime(v1Info.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="p-4 bg-white border border-[#E3E3EA] border-l-4 border-l-emerald-500 rounded-2xl shadow-card">
                  <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                    <span>v{v2Info.versionNumber}</span>
                    <span className="text-[10px] px-2 py-0.5 bg-emerald-50 rounded-md uppercase">Target / New</span>
                  </div>
                  <p className="text-xs text-[#36364A] font-medium truncate mt-1">{v2Info.message}</p>
                  <div className="flex items-center gap-4 text-[11px] text-[#9292A5] mt-2">
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" /> {v2Info.author?.username || 'Unknown'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {formatShortTime(v2Info.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card">
              <DiffViewer diffData={diffData} />
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
