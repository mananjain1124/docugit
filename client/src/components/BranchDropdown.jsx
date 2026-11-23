import { useState, useRef, useEffect } from 'react';
import { GitBranch, ChevronDown, Check, Plus, Search, Tag } from 'lucide-react';

export default function BranchDropdown({
  branches = [],
  currentBranch = 'main',
  onSelectBranch,
  onCreateBranchClick,
  isEditor = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredBranches = branches.filter((b) =>
    b.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      {/* Branch selector button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 border border-gray-300 rounded-xl text-gray-800 text-xs sm:text-sm font-medium transition-all active:scale-[0.98] shadow-sm"
        title="Switch branch"
      >
        <GitBranch className="h-4 w-4 text-purple-600" />
        <span className="font-semibold">{currentBranch}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Popover Menu */}
      {isOpen && (
        <div className="absolute left-0 mt-2 w-72 bg-white border border-gray-200 rounded-2xl shadow-modal z-50 animate-scale-in overflow-hidden">
          {/* Header */}
          <div className="p-3 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-900 flex items-center gap-1.5">
              <GitBranch className="h-3.5 w-3.5 text-purple-600" />
              Switch branches
            </span>
            <span className="text-[11px] bg-purple-100 text-purple-700 font-bold px-2 py-0.5 rounded-full">
              {branches.length}
            </span>
          </div>

          {/* Search Input */}
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <input
                type="text"
                placeholder="Find a branch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:border-brand-500 focus:bg-white transition-all"
                autoFocus
              />
            </div>
          </div>

          {/* Branch list */}
          <div className="max-h-56 overflow-y-auto divide-y divide-gray-50 p-1">
            {filteredBranches.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-400">
                No branches found matching "{search}"
              </div>
            ) : (
              filteredBranches.map((branch) => {
                const isSelected = branch.name === currentBranch;
                return (
                  <button
                    key={branch._id || branch.name}
                    type="button"
                    onClick={() => {
                      onSelectBranch(branch.name);
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-purple-50 text-purple-900 font-semibold'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GitBranch className={`h-3.5 w-3.5 flex-shrink-0 ${isSelected ? 'text-purple-600' : 'text-gray-400'}`} />
                      <span className="truncate">{branch.name}</span>
                      {branch.isDefault && (
                        <span className="text-[10px] uppercase font-bold bg-gray-200 text-gray-600 px-1.5 py-0.2 rounded">
                          default
                        </span>
                      )}
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-purple-600 flex-shrink-0 ml-2" />}
                  </button>
                );
              })
            )}
          </div>

          {/* Create Branch Footer */}
          {isEditor && (
            <div className="p-2 border-t border-gray-100 bg-gray-50/50">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onCreateBranchClick();
                }}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold transition-all active:scale-[0.98] shadow-sm"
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
