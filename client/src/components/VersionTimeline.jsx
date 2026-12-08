import { CheckCircle, Clock, User, RotateCcw, GitBranch } from 'lucide-react';
import { formatShortTime } from '../utils/format';

export default function VersionTimeline({
  versions,
  currentVersionId,
  selectedVersionId,
  onSelect,
  onCompareSelect,
  compareSelection,
}) {
  if (!versions || versions.length === 0) {
    return (
      <div className="p-6 text-sm text-[#9292A5] text-center">
        <div className="w-10 h-10 mx-auto mb-3 bg-[#F0F0F5] rounded-full flex items-center justify-center">
          <Clock className="h-5 w-5 text-[#9292A5]" />
        </div>
        No versions yet.
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {versions.map((v) => {
        const isSelected = v._id === selectedVersionId;
        const isCurrent = v._id === currentVersionId;
        const isCompareSelected = compareSelection?.includes(v._id);
        const isRollback = v.message?.startsWith('Rollback');

        return (
          <div
            key={v._id}
            onClick={() => onSelect(v._id)}
            className={`relative p-3 rounded-xl cursor-pointer transition-colors border ${
              isSelected
                ? 'bg-[#E9E5FF]/70 border-[#A69AEF]'
                : 'bg-white border-[#E3E3EA] hover:bg-[#F0F0F5]/70'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-bold text-[#36364A]">v{v.versionNumber}</span>
                  {v.branchName && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-[#E9E5FF] text-[#403F5E] rounded-md">
                      <GitBranch className="h-2.5 w-2.5" />
                      {v.branchName}
                    </span>
                  )}
                  {isCurrent && (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
                      HEAD
                    </span>
                  )}
                  {v.isApproved && <CheckCircle className="h-3.5 w-3.5 text-emerald-600" title="Approved" />}
                  {isRollback && <RotateCcw className="h-3.5 w-3.5 text-amber-600" title="Rollback version" />}
                </div>
                <p className="text-xs text-[#36364A] mt-1 truncate">{v.message}</p>
                <div className="flex items-center gap-2.5 mt-1.5 text-[11px] text-[#9292A5]">
                  <span className="flex items-center gap-1 truncate">
                    <User className="h-3 w-3" />
                    {v.author?.username || 'Unknown'}
                  </span>
                  <span className="flex items-center gap-1 flex-shrink-0">
                    <Clock className="h-3 w-3" />
                    {formatShortTime(v.createdAt)}
                  </span>
                </div>
              </div>
              {onCompareSelect && (
                <div className="flex-shrink-0 pt-0.5">
                  <input
                    type="checkbox"
                    checked={Boolean(isCompareSelected)}
                    onChange={(e) => {
                      e.stopPropagation();
                      onCompareSelect(v._id);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="h-4 w-4 rounded border-[#E3E3EA] accent-[#403F5E] cursor-pointer"
                    title="Select for diff comparison"
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
