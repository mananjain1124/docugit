import { useState } from 'react';
import { Columns, AlignJustify } from 'lucide-react';

export default function DiffViewer({ diffData }) {
  const [viewMode, setViewMode] = useState('inline');

  if (!diffData || !diffData.changes || diffData.changes.length === 0) {
    return (
      <div className="text-center text-[#9292A5] py-10 bg-[#F0F0F5]/60 border border-[#E3E3EA] rounded-xl text-sm">
        No line differences found.
      </div>
    );
  }

  const { changes, stats } = diffData;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3 p-3 bg-[#F0F0F5]/70 rounded-xl border border-[#E3E3EA]">
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-emerald-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            +{stats.additions} additions
          </span>
          <span className="flex items-center gap-1.5 text-red-700">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            -{stats.deletions} deletions
          </span>
          <span className="text-[#9292A5] font-medium">{stats.unchanged} unchanged</span>
        </div>

        <div className="flex items-center gap-1 bg-white border border-[#E3E3EA] rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('inline')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
              viewMode === 'inline' ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5] hover:text-[#36364A]'
            }`}
          >
            <AlignJustify className="h-3.5 w-3.5" />
            Unified
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
              viewMode === 'split' ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5] hover:text-[#36364A]'
            }`}
          >
            <Columns className="h-3.5 w-3.5" />
            Side by Side
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#E3E3EA] overflow-hidden bg-white">
        {viewMode === 'inline' ? <InlineDiff changes={changes} /> : <SplitDiff changes={changes} />}
      </div>
    </div>
  );
}

function InlineDiff({ changes }) {
  return (
    <div className="font-mono text-xs overflow-x-auto">
      <div className="grid bg-[#F0F0F5] border-b border-[#E3E3EA] text-[#9292A5] text-[10px] font-bold uppercase tracking-wider px-2 py-2">
        <div className="grid grid-cols-[48px_48px_24px_1fr]">
          <span className="text-center">Old</span>
          <span className="text-center">New</span>
          <span />
          <span className="pl-2">Content</span>
        </div>
      </div>

      {changes.map((change, i) => (
        <div key={i} className={`grid grid-cols-[48px_48px_24px_1fr] items-stretch ${getLineBg(change.type)}`}>
          <span className="text-right pr-3 py-0.5 text-[#9292A5] select-none border-r border-[#E3E3EA]/60 text-[11px] leading-5">
            {change.oldLineNumber ?? ''}
          </span>
          <span className="text-right pr-3 py-0.5 text-[#9292A5] select-none border-r border-[#E3E3EA]/60 text-[11px] leading-5">
            {change.newLineNumber ?? ''}
          </span>
          <span className={`text-center py-0.5 font-bold text-[11px] leading-5 select-none ${getLineSymbolColor(change.type)}`}>
            {change.type === 'added' ? '+' : change.type === 'removed' ? '-' : ' '}
          </span>
          <span className="pl-3 py-0.5 whitespace-pre-wrap break-all leading-5 text-[12px] text-[#36364A]">
            {change.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function SplitDiff({ changes }) {
  const leftLines = [];
  const rightLines = [];

  let i = 0;
  while (i < changes.length) {
    const c = changes[i];
    if (c.type === 'unchanged') {
      leftLines.push(c);
      rightLines.push(c);
      i++;
    } else if (c.type === 'removed') {
      const next = changes[i + 1];
      if (next && next.type === 'added') {
        leftLines.push(c);
        rightLines.push(next);
        i += 2;
      } else {
        leftLines.push(c);
        rightLines.push({ type: 'empty', value: '' });
        i++;
      }
    } else if (c.type === 'added') {
      leftLines.push({ type: 'empty', value: '' });
      rightLines.push(c);
      i++;
    } else {
      i++;
    }
  }

  return (
    <div className="font-mono text-xs flex divide-x divide-[#E3E3EA] overflow-x-auto">
      <div className="w-1/2 min-w-[280px]">
        <div className="bg-red-50/70 border-b border-[#E3E3EA] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-red-700">
          Old / Target
        </div>
        {leftLines.map((c, idx) => (
          <SplitLine key={idx} change={c} side="left" />
        ))}
      </div>
      <div className="w-1/2 min-w-[280px]">
        <div className="bg-emerald-50/70 border-b border-[#E3E3EA] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
          New / Source
        </div>
        {rightLines.map((c, idx) => (
          <SplitLine key={idx} change={c} side="right" />
        ))}
      </div>
    </div>
  );
}

function SplitLine({ change, side }) {
  const lineNum = side === 'left' ? change.oldLineNumber : change.newLineNumber;
  if (change.type === 'empty') {
    return (
      <div className="flex bg-[#F0F0F5]/50 min-h-[22px]">
        <span className="w-10 flex-shrink-0 text-right pr-2 text-[#9292A5] select-none border-r border-[#E3E3EA]/60 text-[11px] leading-5 py-0.5" />
        <span className="flex-1 px-2 py-0.5 leading-5" />
      </div>
    );
  }
  return (
    <div className={`flex ${getLineBg(change.type)} min-h-[22px]`}>
      <span className="w-10 flex-shrink-0 text-right pr-2 text-[#9292A5] select-none border-r border-[#E3E3EA]/60 text-[11px] leading-5 py-0.5">
        {lineNum ?? ''}
      </span>
      <span className="flex-1 px-2 py-0.5 whitespace-pre-wrap break-all leading-5 text-[12px] text-[#36364A]">
        {change.value}
      </span>
    </div>
  );
}

function getLineBg(type) {
  switch (type) {
    case 'added':
      return 'bg-emerald-50/70 border-l-2 border-emerald-500';
    case 'removed':
      return 'bg-red-50/70 border-l-2 border-red-500';
    default:
      return 'border-l-2 border-transparent';
  }
}

function getLineSymbolColor(type) {
  switch (type) {
    case 'added':
      return 'text-emerald-700';
    case 'removed':
      return 'text-red-700';
    default:
      return 'text-[#9292A5]';
  }
}
