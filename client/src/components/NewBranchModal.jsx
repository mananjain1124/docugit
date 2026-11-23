import { useState } from 'react';
import { GitBranch, X } from 'lucide-react';

export default function NewBranchModal({
  isOpen,
  onClose,
  onCreate,
  baseVersionNumber = 1,
  loading = false,
}) {
  const [branchName, setBranchName] = useState('');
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
    onCreate(clean);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[2px] animate-fade-in">
      <div className="bg-white border border-gray-200 rounded-2xl p-6 max-w-md w-full mx-4 shadow-modal animate-scale-in">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
              <GitBranch className="h-4.5 w-4.5 text-purple-600" />
            </div>
            <h3 className="text-base font-bold text-gray-900">Create a new branch</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors text-gray-400 hover:text-gray-600"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <p className="text-xs text-gray-500 mb-4 leading-relaxed">
          Branch will diverge from <span className="font-semibold text-purple-700">v{baseVersionNumber}</span>. Changes committed on this branch remain isolated until merged.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
              Branch Name
            </label>
            <input
              type="text"
              required
              value={branchName}
              onChange={(e) => {
                setBranchName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., feature-summary, draft-revisions"
              className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition-all"
              autoFocus
            />
            {error && <p className="text-xs text-red-600 mt-1.5 font-medium">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !branchName.trim()}
              className="px-4 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl transition-all shadow-sm active:scale-[0.98]"
            >
              {loading ? 'Creating...' : 'Create branch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
