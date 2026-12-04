import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  Library,
  Network,
  FolderKanban,
  FileText,
  Compass,
  BarChart3,
  History,
  ArrowLeftRight,
  Settings,
  Search,
  Plus,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { WebMemoryLogo } from '@/components/branding/WebMemoryLogo';
import { useAuth } from '@/lib/auth';
import { cn, getInitials } from '@/lib/utils';
import { SaveResourceModal } from '@/components/resources/SaveResourceModal';
import { CommandPalette } from '@/components/search/CommandPalette';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/resources', label: 'All Resources', icon: Library },
  { to: '/map', label: 'Memory Map', icon: Network, highlight: true },
  { to: '/collections', label: 'Collections', icon: FolderKanban },
  { to: '/notes', label: 'Notes', icon: FileText },
  { to: '/rediscover', label: 'Rediscover', icon: Compass },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/timeline', label: 'Activity', icon: History },
  { to: '/import-export', label: 'Import / Export', icon: ArrowLeftRight },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderNavContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div className={cn('flex items-center justify-between px-4 h-16 border-b border-white/[0.06]', collapsed && !isMobile && 'justify-center px-2')}>
        <NavLink to="/dashboard" className="shrink-0">
          <WebMemoryLogo size="sm" showWordmark={!collapsed || isMobile} />
        </NavLink>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08]"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-white/[0.06] transition-colors"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {collapsed && !isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="w-full flex items-center justify-center p-2.5 mb-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06]"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {NAV_ITEMS.map(({ to, label, icon: Icon, highlight }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 relative',
                collapsed && !isMobile && 'justify-center px-2',
                isActive
                  ? 'bg-gradient-to-r from-violet-600/25 via-indigo-600/15 to-transparent text-white border border-violet-500/30 shadow-[0_0_20px_-8px_rgba(139,92,246,0.6)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.05] border border-transparent'
              )
            }
            title={collapsed && !isMobile ? label : undefined}
          >
            <Icon className={cn('h-4 w-4 shrink-0', highlight && 'text-violet-300')} />
            {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
            {(!collapsed || isMobile) && highlight && (
              <span className="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-violet-500/20 text-violet-200 border border-violet-400/25">
                Graph
              </span>
            )}
          </NavLink>
        ))}
      </div>

      {/* User profile footer */}
      <div className="p-3 border-t border-white/[0.06]">
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] p-2.5',
            collapsed && !isMobile && 'flex-col justify-center p-2'
          )}
        >
          <div
            className="h-8 w-8 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
            style={{ backgroundColor: user?.avatarColor || '#8b5cf6' }}
          >
            {user ? getInitials(user.name) : 'WM'}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{user?.name}</div>
              <div className="text-[11px] text-slate-400 truncate">{user?.email}</div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
            title="Log out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#050816]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 border-r border-white/[0.07] bg-[#070b1d]/85 backdrop-blur-xl transition-all duration-200 sticky top-0 h-screen z-30',
          collapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative z-10 w-72 max-w-[85vw] h-full bg-[#070b1d] border-r border-white/[0.1]"
            >
              {renderNavContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 border-b border-white/[0.06] bg-[#050816]/75 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-300 hover:bg-white/[0.08]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2.5 w-full max-w-md rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] px-3.5 py-2 text-sm text-slate-400 transition-colors"
            >
              <Search className="h-4 w-4 text-violet-300 shrink-0" />
              <span className="truncate flex-1 text-left">Search your web memory...</span>
              <kbd className="hidden sm:inline-flex items-center rounded-md bg-white/[0.06] border border-white/[0.1] px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSaveOpen(true)}
              className="btn-primary px-3.5 py-2 text-xs sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Save Resource</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 min-w-0">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="h-full"
          >
            {children}
          </motion.div>
        </main>
      </div>

      <SaveResourceModal open={saveOpen} onClose={() => setSaveOpen(false)} />
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
