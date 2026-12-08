const WORKFLOW_COLORS = {
  Draft: 'bg-[#F0F0F5] text-[#36364A] border-[#E3E3EA]',
  Submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  'Under Review': 'bg-[#E9E5FF] text-[#403F5E] border-[#D6CEFF]',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  'Revision Required': 'bg-amber-50 text-amber-700 border-amber-200',
  Published: 'bg-violet-50 text-violet-700 border-violet-200',
};

const MR_COLORS = {
  open: 'bg-blue-50 text-blue-700 border-blue-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  changes_requested: 'bg-amber-50 text-amber-700 border-amber-200',
  merged: 'bg-[#E9E5FF] text-[#403F5E] border-[#D6CEFF]',
  closed: 'bg-[#F0F0F5] text-[#9292A5] border-[#E3E3EA]',
};

export function WorkflowStatusBadge({ status }) {
  const label = status || 'Draft';
  const style = WORKFLOW_COLORS[label] || WORKFLOW_COLORS.Draft;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${style}`}>
      {label}
    </span>
  );
}

export function MrStatusBadge({ status }) {
  const label = (status || 'open').replace('_', ' ');
  const style = MR_COLORS[status] || MR_COLORS.open;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold rounded-full border capitalize ${style}`}>
      {label}
    </span>
  );
}
