import { useState, useRef } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Users,
  Globe,
  PlusSquare,
  GitBranch,
  History,
  GitPullRequest,
  ShieldCheck,
  MessageSquare,
  KeyRound,
  Activity,
  UserCircle,
  Settings,
  BarChart2,
  UserCog,
  Search,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LogOut,
  ChevronDown,
  Wifi,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import NotificationsMenu from '../components/NotificationsMenu';
import ThemeToggle from '../components/ThemeToggle';
import { useClickOutside } from '../hooks/useClickOutside';

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  useClickOutside(userMenuRef, () => setUserMenuOpen(false));

  const isAdmin = user?.role === 'admin';

  const sections = [
    {
      label: 'WORKSPACE',
      items: [
        { to: '/', icon: LayoutDashboard, text: 'Dashboard', end: true },
        { to: '/documents', icon: FileText, text: 'My Documents' },
        { to: '/shared', icon: Users, text: 'Shared Documents' },
        { to: '/explore', icon: Globe, text: 'Explore Public' },
        { to: '/documents/new', icon: PlusSquare, text: 'Create / Upload' },
      ],
    },
    {
      label: 'VERSION CONTROL',
      items: [
        { to: '/branches', icon: GitBranch, text: 'Branches' },
        { to: '/versions', icon: History, text: 'Version History' },
        { to: '/merge-requests', icon: GitPullRequest, text: 'Merge Requests' },
      ],
    },
    {
      label: 'COLLABORATION',
      items: [
        { to: '/approvals', icon: ShieldCheck, text: 'Review & Approvals' },
        { to: '/comments', icon: MessageSquare, text: 'Comments' },
        { to: '/access-requests', icon: KeyRound, text: 'Access Requests' },
        { to: '/activity', icon: Activity, text: 'Activity History' },
      ],
    },
    {
      label: 'ACCOUNT',
      items: [
        { to: '/profile', icon: UserCircle, text: 'My Profile' },
        { to: '/settings', icon: Settings, text: 'Settings' },
      ],
    },
    ...(isAdmin
      ? [
          {
            label: 'ADMIN',
            items: [
              { to: '/users', icon: UserCog, text: 'User Directory' },
              { to: '/analytics', icon: BarChart2, text: 'Workspace Summary' },
            ],
          },
        ]
      : [
          {
            label: 'WORKSPACE INSIGHTS',
            items: [{ to: '/analytics', icon: BarChart2, text: 'Workspace Summary' }],
          },
        ]),
  ];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (q) {
      navigate(`/documents?search=${encodeURIComponent(q)}`);
    } else {
      navigate('/documents');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderNavContent = (isMobile = false) => (
    <div className="og-sidebar flex flex-col h-full bg-[#403F5E] text-white select-none">
      {/* Sidebar Brand Header */}
      <div className="og-sidebar-chrome h-16 px-4 bg-[#36354F] flex items-center justify-between border-b border-white/10 flex-shrink-0">
        <Link to="/" className="flex items-center gap-2.5 min-w-0" onClick={() => setMobileOpen(false)}>
          <div className="w-8 h-8 rounded-lg bg-[#A69AEF] flex items-center justify-center flex-shrink-0">
            <GitBranch className="h-4.5 w-4.5 text-[#36354F]" />
          </div>
          {(!collapsed || isMobile) && (
            <span className="text-base font-bold tracking-tight text-white truncate">
              Office<span className="text-[#E9E5FF]">Git</span>
            </span>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-white/70 hover:text-white rounded-lg"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Scrollable Navigation Sections */}
      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
        {sections.map((section) => (
          <div key={section.label}>
            {(!collapsed || isMobile) && (
              <p className="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-white/45 uppercase">
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed && !isMobile ? item.text : undefined}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'og-sidebar-active bg-[#E9E5FF] text-[#36364A] font-semibold'
                          : 'og-sidebar-link text-white/80 hover:bg-[#36354F] hover:text-white'
                      } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
                    }
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.text}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className="og-sidebar-chrome p-3 bg-[#36354F] border-t border-white/10 flex-shrink-0">
        {(!collapsed || isMobile) ? (
          <div className="flex items-center justify-between text-xs text-white/75 px-1">
            <span className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-white/40'}`} />
              {connected ? 'Realtime Connected' : 'Realtime Offline'}
            </span>
            <span className="capitalize px-2 py-0.5 rounded bg-white/10 text-[10px] font-semibold">
              {user?.role || 'member'}
            </span>
          </div>
        ) : (
          <div className="flex justify-center" title={connected ? 'Realtime Connected' : 'Realtime Offline'}>
            <span className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-white/40'}`} />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="og-page-canvas min-h-screen bg-[#F0F0F5] flex text-[#36364A]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block flex-shrink-0 transition-all duration-200 sticky top-0 h-screen z-30 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-[#36354F]/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{renderNavContent(true)}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-[#E3E3EA] sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-xl border border-[#E3E3EA] text-[#36364A] hover:bg-[#F0F0F5]"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9292A5]" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search documents, tags, or descriptions..."
                className="w-full pl-10 pr-4 py-2 bg-[#F0F0F5] border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] placeholder-[#9292A5] focus:bg-white focus:border-[#A69AEF] focus:outline-none transition-colors"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                connected
                  ? 'bg-[#E9E5FF] text-[#403F5E] border-[#D6CEFF]'
                  : 'bg-[#F0F0F5] text-[#9292A5] border-[#E3E3EA]'
              }`}
              title={connected ? 'Socket.IO live channel connected' : 'Socket.IO offline'}
            >
              <Wifi className="h-3 w-3" />
              {connected ? 'Live' : 'Sync'}
            </span>

            <ThemeToggle />

            <NotificationsMenu />

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-xl border border-[#E3E3EA] bg-white hover:bg-[#F0F0F5] transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-[#E9E5FF] text-[#403F5E] flex items-center justify-center font-bold text-xs">
                  {(user?.username || user?.email || 'U').charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-[#36364A] leading-tight">{user?.username}</p>
                  <p className="text-[10px] text-[#9292A5] capitalize leading-tight">{user?.role}</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#9292A5]" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-[#E3E3EA] rounded-xl shadow-modal py-1.5 z-50 animate-fade-in">
                  <Link
                    to="/profile"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#36364A] hover:bg-[#F0F0F5]"
                  >
                    <UserCircle className="h-4 w-4 text-[#9292A5]" />
                    My Profile
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#36364A] hover:bg-[#F0F0F5]"
                  >
                    <Settings className="h-4 w-4 text-[#9292A5]" />
                    Settings
                  </Link>
                  <div className="my-1 border-t border-[#E3E3EA]" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto page-enter">
          {children}
        </main>
      </div>
    </div>
  );
}
