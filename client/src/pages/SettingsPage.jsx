import { useState } from 'react';
import { Wifi, Bell, ShieldCheck, Sun, Moon } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const { connected, notifications, markAllRead } = useSocket();
  const { logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [compactTables, setCompactTables] = useState(
    localStorage.getItem('officegit_compact_tables') === 'true'
  );

  const toggleCompact = () => {
    const next = !compactTables;
    setCompactTables(next);
    localStorage.setItem('officegit_compact_tables', String(next));
    toast.success(`Table density preference saved (${next ? 'Compact' : 'Standard'})`);
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#36364A]">Workspace Settings</h1>
          <p className="text-sm text-[#9292A5] mt-0.5">
            Client preferences, notification state, and real-time connection diagnostics.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card space-y-4">
            <h2 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
              <Wifi className="h-4 w-4 text-[#403F5E]" />
              Real-Time Channel
            </h2>
            <p className="text-xs text-[#9292A5]">
              Socket.IO handles live document presence and instant notifications.
            </p>
            <div className="p-3.5 rounded-xl bg-[#F0F0F5]/70 border border-[#E3E3EA] flex items-center justify-between text-xs">
              <span className="font-semibold text-[#36364A]">Socket Status</span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-semibold ${
                  connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {connected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>

          <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card space-y-4">
            <h2 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#403F5E]" />
              Notifications &amp; Display
            </h2>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#36364A] font-medium">Loaded notifications</span>
              <button
                type="button"
                onClick={markAllRead}
                className="px-3 py-1.5 bg-[#E9E5FF] hover:bg-[#D6CEFF] text-[#36364A] font-semibold rounded-lg"
              >
                Mark all read ({notifications.filter((n) => !n.read).length} unread)
              </button>
            </div>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E3E3EA]">
              <span className="text-[#36364A] font-medium">Compact table rows preference</span>
              <button
                type="button"
                onClick={toggleCompact}
                className="px-3 py-1.5 bg-white border border-[#E3E3EA] hover:bg-[#F0F0F5] text-[#36364A] font-semibold rounded-lg"
              >
                {compactTables ? 'Compact' : 'Standard'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E3E3EA]">
              <span className="text-[#36364A] font-medium">Appearance theme</span>
              <div className="inline-flex items-center gap-1 bg-[#F0F0F5] border border-[#E3E3EA] p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setTheme('light');
                    toast.success('Light theme enabled');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    theme === 'light'
                      ? 'bg-white text-[#36364A] shadow-card'
                      : 'text-[#9292A5] hover:text-[#36364A]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTheme('dark');
                    toast.success('Dark theme enabled');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    theme === 'dark'
                      ? 'bg-[#5E50C6] text-white shadow-card'
                      : 'text-[#9292A5] hover:text-[#36364A]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  Dark
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-5 shadow-card flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-[#403F5E]" />
            <div>
              <p className="text-sm font-bold text-[#36364A]">Session Security</p>
              <p className="text-xs text-[#9292A5]">
                Your JWT token is attached automatically to API and WebSocket requests.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl"
          >
            Sign Out Everywhere on This Browser
          </button>
        </div>
      </div>
    </AppLayout>
  );
}
