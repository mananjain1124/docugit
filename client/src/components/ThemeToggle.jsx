import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ showLabel = false, className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`og-theme-toggle inline-flex items-center justify-center gap-2 rounded-xl border border-[#E3E3EA] bg-white text-[#36364A] hover:bg-[#F0F0F5] hover:border-[#A69AEF] transition-colors ${
        showLabel ? 'px-3 py-1.5 text-xs font-semibold' : 'p-2'
      } ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400 flex-shrink-0" />
      ) : (
        <Moon className="h-4 w-4 text-[#403F5E] flex-shrink-0" />
      )}
      {showLabel && <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>}
    </button>
  );
}
