import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  Send,
  ShieldCheck,
  AlertCircle,
  Globe,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { workflowService } from '../services';
import { WorkflowStatusBadge } from './StatusBadge';
import ConfirmModal from './ConfirmModal';
import { formatShortTime } from '../utils/format';
import toast from 'react-hot-toast';

const PIPELINE_STEPS = ['Draft', 'Submitted', 'Under Review', 'Approved', 'Published'];

const TRANSITION_LABELS = {
  Submitted: 'Submit for Review',
  'Under Review': 'Start Review',
  Approved: 'Approve',
  Rejected: 'Reject',
  'Revision Required': 'Request Revision',
  Published: 'Publish',
  Draft: 'Return to Draft',
};

const IMPORTANT_TRANSITIONS = new Set(['Approved', 'Rejected', 'Revision Required', 'Published']);

export default function WorkflowBanner({ documentId, onTransitioned }) {
  const [workflow, setWorkflow] = useState(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [pendingTarget, setPendingTarget] = useState(null);

  const fetchWorkflow = useCallback(async () => {
    try {
      const data = await workflowService.getWorkflow(documentId);
      setWorkflow(data);
    } catch {
      // Handled silently if parent document failed
    }
  }, [documentId]);

  useEffect(() => {
    fetchWorkflow();
  }, [fetchWorkflow]);

  const executeTransition = async (targetStatus) => {
    setSubmitting(true);
    try {
      const res = await workflowService.transition(documentId, {
        targetStatus,
        comment,
      });
      setWorkflow((prev) => ({ ...prev, ...res }));
      setComment('');
      setPendingTarget(null);
      toast.success(`Workflow updated to "${targetStatus}"`);
      if (onTransitioned) onTransitioned();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Workflow transition failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleActionClick = (targetStatus) => {
    if (IMPORTANT_TRANSITIONS.has(targetStatus)) {
      setPendingTarget(targetStatus);
    } else {
      executeTransition(targetStatus);
    }
  };

  if (!workflow) return null;

  const currentIdx = PIPELINE_STEPS.indexOf(workflow.workflowStatus);
  const allowedNext = workflow.allowedNextStates || [];

  return (
    <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card mb-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#9292A5]">
            Approval Lifecycle
          </span>
          <WorkflowStatusBadge status={workflow.workflowStatus} />
          {workflow.publishedVersionId && (
            <span className="text-xs text-[#403F5E] font-semibold flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" />
              Published v{workflow.publishedVersionId.versionNumber}
            </span>
          )}
        </div>

        <div className="hidden lg:flex items-center gap-1.5">
          {PIPELINE_STEPS.map((step, idx) => {
            const reached = currentIdx >= idx;
            const isCurrent = workflow.workflowStatus === step;
            return (
              <div key={step} className="flex items-center gap-1.5">
                <span
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg flex items-center gap-1 border ${
                    isCurrent
                      ? 'bg-[#403F5E] text-white border-[#403F5E]'
                      : reached
                      ? 'bg-[#E9E5FF] text-[#36364A] border-[#D6CEFF]'
                      : 'bg-[#F0F0F5] text-[#9292A5] border-[#E3E3EA]'
                  }`}
                >
                  {reached ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  {step}
                </span>
                {idx < PIPELINE_STEPS.length - 1 && <span className="text-[#9292A5] text-xs">→</span>}
              </div>
            );
          })}
        </div>
      </div>

      {allowedNext.length > 0 && (
        <div className="mt-3 pt-3 border-t border-[#E3E3EA] flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Optional review note for transition..."
            className="flex-1 min-w-[200px] px-3 py-1.5 bg-[#F0F0F5] border border-[#E3E3EA] rounded-xl text-xs text-[#36364A] focus:outline-none focus:bg-white focus:border-[#A69AEF]"
          />
          {allowedNext.map((nextState) => {
            const isReject = nextState === 'Rejected';
            const isRevision = nextState === 'Revision Required';
            const isDraft = nextState === 'Draft';
            const btnStyle = isReject
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : isRevision
              ? 'bg-amber-500 hover:bg-amber-600 text-white'
              : isDraft
              ? 'bg-white border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A]'
              : 'bg-[#403F5E] hover:bg-[#36354F] text-white';

            return (
              <button
                key={nextState}
                type="button"
                disabled={submitting}
                onClick={() => handleActionClick(nextState)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-1.5 ${btnStyle}`}
              >
                {nextState === 'Submitted' && <Send className="h-3 w-3" />}
                {nextState === 'Approved' && <ShieldCheck className="h-3 w-3" />}
                {nextState === 'Revision Required' && <AlertCircle className="h-3 w-3" />}
                {TRANSITION_LABELS[nextState] || nextState}
              </button>
            );
          })}
        </div>
      )}

      {workflow.workflowHistory?.length > 0 && (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="text-[11px] font-semibold text-[#9292A5] hover:text-[#36364A] flex items-center gap-1"
          >
            {showHistory ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            Approval Transitions History ({workflow.workflowHistory.length})
          </button>
          {showHistory && (
            <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
              {[...workflow.workflowHistory].reverse().map((h, i) => (
                <div
                  key={i}
                  className="text-xs flex items-center justify-between gap-2 bg-[#F0F0F5]/60 border border-[#E3E3EA] px-3 py-1.5 rounded-xl"
                >
                  <div>
                    <span className="font-semibold text-[#36364A]">{h.status}</span>
                    <span className="text-[#9292A5]"> by {h.changedBy?.username || 'System'}</span>
                    {h.comment && <span className="text-[#36364A] italic"> — "{h.comment}"</span>}
                  </div>
                  <span className="text-[11px] text-[#9292A5] flex-shrink-0">
                    {formatShortTime(h.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(pendingTarget)}
        title={`Confirm "${TRANSITION_LABELS[pendingTarget] || pendingTarget}"`}
        message={`Move this document from "${workflow.workflowStatus}" to "${pendingTarget}"? This transition will be recorded in the workflow history and audit log.`}
        confirmText={TRANSITION_LABELS[pendingTarget] || pendingTarget}
        danger={pendingTarget === 'Rejected'}
        loading={submitting}
        onConfirm={() => executeTransition(pendingTarget)}
        onCancel={() => setPendingTarget(null)}
      />
    </div>
  );
}
