import { useState, useRef } from 'react';
import { GitBranch, ChevronDown, Check, Plus, Search, Trash2 } from 'lucide-react';
import { useClickOutside } from '../hooks/useClickOutside';

export default function BranchDropdown({
  branches = [],
  currentBranch = 'main',
  onSelectBranch,
  onCreateBranchClick,
  onDeleteBranch,
  isEditor = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);

  useClickOutside(dropdownRef, () => setIsOpen(false));

  const filteredBranches = branches.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 bg-[#E9E5FF] hover:bg-[#D6CEFF] border border-[#D6CEFF] rounded-xl text-[#36364A] text-xs sm:text-sm font-semibold transition-colors"
        title="Switch branch"
      >
        <GitBranch className="h-3.5 w-3.5 text-[#403F5E]" />
        <span className="truncate max-w-[140px]">{currentBranch}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#403F5E] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-2 w-80 bg-white border border-[#E3E3EA] rounded-2xl shadow-modal z-50 animate-scale-in overflow-hidden">
          <div className="p-3 border-b border-[#E3E3EA] bg-[#F0F0F5]/70 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#36364A] flex items-center gap-1.5">
              <GitBranch className="h-3.5 w-3.5 text-[#403F5E]" />
              Switch branches
            </span>
            <span className="text-[11px] bg-[#E9E5FF] text-[#403F5E] font-bold px-2 py-0.5 rounded-full">
              {branches.length}
            </span>
          </div>

          <div className="p-2 border-b border-[#E3E3EA]">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9292A5]" />
              <input
                type="text"
                placeholder="Filter branches..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-[#F0F0F5] border border-[#E3E3EA] rounded-lg text-xs text-[#36364A] placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF] focus:bg-white"
                autoFocus
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-[#E3E3EA]/60 p-1">
            {filteredBranches.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#9292A5]">
                No branches match "{search}"
              </div>
            ) : (
              filteredBranches.map((branch) => {
                const isSelected = branch.name === currentBranch;
                return (
                  <div
                    key={branch._id || branch.name}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors ${
                      isSelected ? 'bg-[#E9E5FF] text-[#36364A] font-semibold' : 'text-[#36364A] hover:bg-[#F0F0F5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBranch(branch.name);
                        setIsOpen(false);
                        setSearch('');
                      }}
                      className="flex-1 flex items-center gap-2 min-w-0 text-left"
                    >
                      <GitBranch className="h-3.5 w-3.5 text-[#403F5E] flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{branch.name}</span>
                          {branch.isDefault && (
                            <span className="text-[10px] uppercase font-bold bg-[#403F5E] text-white px-1.5 py-0.2 rounded">
                              default
                            </span>
                          )}
                        </div>
                        {branch.headVersionId?.versionNumber && (
                          <p className="text-[10px] text-[#9292A5] truncate">
                            HEAD: v{branch.headVersionId.versionNumber}
                          </p>
                        )}
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-[#403F5E] flex-shrink-0" />}
                    </button>

                    {isEditor && !branch.isDefault && onDeleteBranch && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsOpen(false);
                          onDeleteBranch(branch.name);
                        }}
                        className="ml-2 p-1 text-[#9292A5] hover:text-red-600 rounded"
                        title={`Delete branch ${branch.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {isEditor && onCreateBranchClick && (
            <div className="p-2 border-t border-[#E3E3EA] bg-[#F0F0F5]/60">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onCreateBranchClick();
                }}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-[#403F5E] hover:bg-[#36354F] text-white rounded-xl text-xs font-semibold transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Create new branch
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
