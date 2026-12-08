import { useState } from 'react';
import { GitBranch, X } from 'lucide-react';

export default function NewBranchModal({
  isOpen,
  onClose,
  onCreate,
  baseVersionNumber = 1,
  versions = [],
  selectedFromVersionId = null,
  loading = false,
}) {
  const [branchName, setBranchName] = useState('');
  const [fromVersionId, setFromVersionId] = useState(selectedFromVersionId || '');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = branchName.trim().toLowerCase();

    if (!clean) {
      setError('Branch name is required');
      return;
    }

    if (!/^[a-zA-Z0-9_\-\/]+$/.test(clean)) {
      setError('Only letters, numbers, hyphens (-), underscores (_), and slashes (/) are allowed');
      return;
    }

    setError('');
    onCreate(clean, fromVersionId || selectedFromVersionId || undefined);
    setBranchName('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#36354F]/40 backdrop-blur-[1px] p-4 animate-fade-in">
      <div className="bg-white border border-[#E3E3EA] rounded-2xl p-6 max-w-md w-full shadow-modal animate-scale-in">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E9E5FF] flex items-center justify-center">
              <GitBranch className="h-4 w-4 text-[#403F5E]" />
            </div>
            <h3 className="text-base font-bold text-[#36364A]">Create a new branch</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-[#F0F0F5] rounded-lg transition-colors text-[#9292A5] hover:text-[#36364A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#9292A5] mb-4 leading-relaxed">
          Create an isolated branch. Commits on this branch stay independent until merged via a Merge Request.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#36364A] mb-1.5">Branch Name</label>
            <input
              type="text"
              required
              value={branchName}
              onChange={(e) => {
                setBranchName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. feature-summary, legal-review"
              className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-[#36364A] text-sm placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF]"
              autoFocus
            />
            {error && <p className="text-xs text-red-600 mt-1.5 font-medium">{error}</p>}
          </div>

          {versions.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                Base Version (default: v{baseVersionNumber})
              </label>
              <select
                value={fromVersionId || selectedFromVersionId || ''}
                onChange={(e) => setFromVersionId(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
              >
                <option value="">Active version (v{baseVersionNumber})</option>
                {versions.map((v) => (
                  <option key={v._id} value={v._id}>
                    v{v.versionNumber} ({v.branchName || 'main'}) — {v.message}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-[#36364A] bg-white hover:bg-[#F0F0F5] border border-[#E3E3EA] rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !branchName.trim()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-50 rounded-xl"
            >
              {loading ? 'Creating...' : 'Create Branch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
