import { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, Clock, Send, ShieldCheck, AlertCircle, Globe, ChevronDown, ChevronUp } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

const PIPELINE_STEPS = ['Draft', 'Submitted', 'Under Review', 'Approved', 'Published'];

const STATUS_STYLE = {
  Draft: 'bg-gray-100 text-gray-700 border-gray-300',
  Submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  'Under Review': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Revision Required': 'bg-amber-50 text-amber-700 border-amber-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Published: 'bg-purple-50 text-purple-700 border-purple-200',
};

const ACTION_COLOR = {
  Submitted: 'bg-blue-600 hover:bg-blue-700 text-white',
  'Under Review': 'bg-indigo-600 hover:bg-indigo-700 text-white',
  Approved: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  Published: 'bg-purple-600 hover:bg-purple-700 text-white',
  'Revision Required': 'bg-amber-500 hover:bg-amber-600 text-white',
  Rejected: 'bg-red-600 hover:bg-red-700 text-white',
  Draft: 'bg-white border border-gray-300 hover:bg-gray-50 text-gray-700',
};

export default function WorkflowBanner({ documentId, onTransitioned }) {
  const [workflow, setWorkflow] = useState(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const fetchWorkflow = useCallback(async () => {
    try {
      const res = await api.get(`/documents/${documentId}/workflow`);
      setWorkflow(res.data);
    } catch (err) {
      console.error('Failed to fetch workflow:', err);
    }
  }, [documentId]);

  useEffect(() => {
    fetchWorkflow();
  }, [fetchWorkflow]);

  const handleTransition = async (targetStatus) => {
    setSubmitting(true);
    try {
      const res = await api.post(`/documents/${documentId}/workflow/transition`, {
        targetStatus,
        comment,
      });
      setWorkflow((prev) => ({ ...prev, ...res.data }));
      setComment('');
      toast.success(`Document moved to "${targetStatus}"`);
      if (onTransitioned) onTransitioned();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Workflow transition failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (!workflow) return null;

  const currentIdx = PIPELINE_STEPS.indexOf(workflow.workflowStatus);
  const allowedNext = workflow.allowedNextStates || [];

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-card mb-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Approval Stage
          </span>
          <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full border ${STATUS_STYLE[workflow.workflowStatus]}`}>
            {workflow.workflowStatus}
          </span>
          {workflow.publishedVersionId && (
            <span className="text-xs text-purple-700 font-medium flex items-center gap-1">
              <Globe className="h-3.5 w-3.5" />
              Published v{workflow.publishedVersionId.versionNumber}
            </span>
          )}
        </div>

        {/* Visual Stepper */}
        <div className="hidden lg:flex items-center gap-1.5">
          {PIPELINE_STEPS.map((step, idx) => {
            const reached = currentIdx >= idx;
            const isCurrent = workflow.workflowStatus === step;
            return (
              <div key={step} className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-md flex items-center gap-1 ${
                    isCurrent
                      ? 'bg-brand-600 text-white'
                      : reached
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  {reached ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  {step}
                </span>
                {idx < PIPELINE_STEPS.length - 1 && <span className="text-gray-300 text-xs">→</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Transition Actions */}
      {allowedNext.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Optional review note for stage transition..."
            className="flex-1 min-w-[200px] px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:bg-white focus:border-brand-400"
          />
          {allowedNext.map((nextState) => (
            <button
              key={nextState}
              disabled={submitting}
              onClick={() => handleTransition(nextState)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center gap-1 ${
                ACTION_COLOR[nextState] || 'bg-brand-600 text-white'
              }`}
            >
              {nextState === 'Submitted' && <Send className="h-3 w-3" />}
              {nextState === 'Approved' && <ShieldCheck className="h-3 w-3" />}
              {nextState === 'Revision Required' && <AlertCircle className="h-3 w-3" />}
              {nextState}
            </button>
          ))}
        </div>
      )}

      {/* History Toggle */}
      {workflow.workflowHistory?.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="text-[11px] font-semibold text-gray-500 hover:text-gray-800 flex items-center gap-1"
          >
            {showHistory ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            Approval Stage History ({workflow.workflowHistory.length})
          </button>
          {showHistory && (
            <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
              {[...workflow.workflowHistory].reverse().map((h, i) => (
                <div key={i} className="text-xs flex items-center justify-between bg-gray-50 px-3 py-1.5 rounded-lg">
                  <div>
                    <span className="font-semibold text-gray-900">{h.status}</span>
                    <span className="text-gray-500"> by {h.changedBy?.username || 'System'}</span>
                    {h.comment && <span className="text-gray-600 italic"> — "{h.comment}"</span>}
                  </div>
                  <span className="text-[11px] text-gray-400">
                    {new Date(h.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
