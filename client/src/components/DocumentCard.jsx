import { useNavigate } from 'react-router-dom';
import { FileText, Edit2, Eye, ShieldCheck, Users, Clock, Globe } from 'lucide-react';
import { WorkflowStatusBadge } from './StatusBadge';
import { formatDate } from '../utils/format';

export default function DocumentCard({ doc, isExplore = false }) {
  const navigate = useNavigate();
  const { accessStats, contributorsCount } = doc;

  return (
    <div
      onClick={() => navigate(`/document/${doc.id || doc._id}`)}
      className="bg-white border border-[#E3E3EA] rounded-2xl p-5 hover:shadow-card-hover hover:border-[#A69AEF] cursor-pointer transition-all flex flex-col shadow-card h-full"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 bg-[#E9E5FF] rounded-xl flex items-center justify-center flex-shrink-0">
            <FileText className="h-4.5 w-4.5 text-[#403F5E]" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#36364A] truncate">{doc.title}</h3>
            <p className="text-xs text-[#9292A5] mt-0.5 truncate">
              by <span className="font-medium text-[#36364A]">{doc.owner}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <WorkflowStatusBadge status={doc.workflowStatus} />
          {isExplore && doc.visibility === 'public' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F0F0F5] text-[#36364A] text-[10px] font-semibold rounded-md border border-[#E3E3EA]">
              <Globe className="h-2.5 w-2.5" />
              Public
            </span>
          )}
        </div>
      </div>

      {doc.description && (
        <p className="text-xs text-[#9292A5] line-clamp-2 mb-3">{doc.description}</p>
      )}

      {doc.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {doc.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 bg-[#F0F0F5] text-[#36364A] text-[10px] font-medium rounded-md border border-[#E3E3EA]"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto space-y-2.5">
        <div className="flex items-center justify-between text-[11px] text-[#9292A5]">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDate(doc.updatedAt)}
          </span>
          {doc.currentVersionId?.versionNumber && (
            <span className="font-mono font-semibold text-[#403F5E]">
              v{doc.currentVersionId.versionNumber}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs font-medium text-[#9292A5] bg-[#F0F0F5]/70 px-3 py-2 rounded-xl border border-[#E3E3EA]">
          <span className="flex items-center gap-1" title="Editors">
            <Edit2 className="h-3 w-3 text-[#403F5E]" /> {accessStats?.editors || 0}
          </span>
          <span className="flex items-center gap-1" title="Viewers">
            <Eye className="h-3 w-3 text-[#403F5E]" /> {accessStats?.viewers || 0}
          </span>
          <span className="flex items-center gap-1" title="Approvers">
            <ShieldCheck className="h-3 w-3 text-[#403F5E]" /> {accessStats?.approvers || 0}
          </span>
          <span className="flex items-center gap-1 ml-auto text-[#403F5E] font-semibold" title="Contributors">
            <Users className="h-3 w-3" /> {contributorsCount || 0}
          </span>
        </div>
      </div>
    </div>
  );
}
