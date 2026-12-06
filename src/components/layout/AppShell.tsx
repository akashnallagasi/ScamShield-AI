import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Bot,
  Dna,
  FileSearch,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Radar,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { ProductTour } from '../tour/ProductTour';

export function AppShell() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications-unread-count', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user!.id)
        .eq('is_read', false);
      if (error) return 0;
      return count ?? 0;
    },
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/history?q=${encodeURIComponent(q)}`);
    setMobileOpen(false);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const displayName = profile?.full_name?.trim() || user?.email?.split('@')[0] || 'Analyst';
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-2.5 px-2.5 py-2 rounded text-[14px] transition-colors duration-100 ${
      isActive
        ? 'bg-surface-container-high text-primary font-bold border border-outline-variant'
        : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-transparent'
    }`;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface">
      <ProductTour />

      {/* Persistent Left Sidebar (240px on desktop) */}
      <aside className="w-full lg:w-[240px] lg:min-h-screen shrink-0 bg-surface-container-low border-b lg:border-b-0 lg:border-r border-outline-variant flex flex-col justify-between">
        <div className="flex flex-col">
          {/* Brand Header */}
          <div className="h-14 px-4 border-b border-outline-variant flex items-center justify-between">
            <NavLink to="/dashboard" className="flex items-center gap-2.5 rounded focus:outline-none focus:ring-2 focus:ring-primary">
              <ShieldCheck className="w-5 h-5 text-primary shrink-0" />
              <span className="font-title text-[15px] font-semibold text-on-surface leading-none">
                ScamShield AI
              </span>
            </NavLink>
            <button
              type="button"
              aria-label="Toggle navigation"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {/* Navigation Links */}
          <nav
            aria-label="Main navigation"
            className={`${mobileOpen ? 'flex' : 'hidden'} lg:flex flex-col gap-5 p-3`}
          >
            <div className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-bold tracking-[0.3px] text-outline px-2.5 py-1 uppercase">
                Workspace
              </span>
              <NavLink
                to="/dashboard"
                data-tour="nav-dashboard"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutDashboard className="w-[18px] h-[18px]" />
                  <span>Dashboard</span>
                </span>
              </NavLink>
              <NavLink
                to="/scanner"
                data-tour="nav-scanner"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <Radar className="w-[18px] h-[18px]" />
                  <span>Scanner</span>
                </span>
              </NavLink>
              <NavLink
                to="/history"
                data-tour="nav-history"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <History className="w-[18px] h-[18px]" />
                  <span>Scan history</span>
                </span>
              </NavLink>
              <NavLink
                to="/notifications"
                data-tour="nav-notifications"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <Bell className="w-[18px] h-[18px]" />
                  <span>Notifications</span>
                </span>
                {unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-bold tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            </div>

            <div className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-bold tracking-[0.3px] text-outline px-2.5 py-1 uppercase">
                Intelligence
              </span>
              <NavLink
                to="/reports"
                data-tour="nav-reports"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <FileSearch className="w-[18px] h-[18px]" />
                  <span>Investigation reports</span>
                </span>
              </NavLink>
              <NavLink
                to="/scam-dna"
                data-tour="nav-scam-dna"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <Dna className="w-[18px] h-[18px]" />
                  <span>Scam DNA</span>
                </span>
              </NavLink>
              <NavLink
                to="/trustgraph"
                data-tour="nav-trustgraph"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <Network className="w-[18px] h-[18px]" />
                  <span>TrustGraph</span>
                </span>
              </NavLink>
              <NavLink
                to="/assistant"
                data-tour="nav-assistant"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <Bot className="w-[18px] h-[18px]" />
                  <span>Security Assistant</span>
                </span>
              </NavLink>
            </div>

            <div className="flex flex-col gap-1">
              <span className="font-label text-[11px] font-bold tracking-[0.3px] text-outline px-2.5 py-1 uppercase">
                Support &amp; Account
              </span>
              <NavLink
                to="/help"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <HelpCircle className="w-[18px] h-[18px]" />
                  <span>Help Centre</span>
                </span>
              </NavLink>
              <NavLink
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <User className="w-[18px] h-[18px]" />
                  <span>Profile</span>
                </span>
              </NavLink>
              <NavLink
                to="/settings"
                onClick={() => setMobileOpen(false)}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="w-[18px] h-[18px]" />
                  <span>Settings</span>
                </span>
              </NavLink>
            </div>
          </nav>
        </div>

        {/* User Identity Footer */}
        <div className="hidden lg:flex items-center justify-between gap-2 p-3.5 border-t border-outline-variant bg-surface-container-low">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0 text-[12px] font-bold text-on-surface">
              {initials}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[12px] font-bold text-on-surface truncate">{displayName}</span>
              <span className="text-[11px] text-on-surface-variant truncate">
                {profile?.role || 'Security Analyst'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="p-1.5 rounded text-outline hover:text-error hover:bg-surface-container-high transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Navigation (56px) */}
        <header className="h-14 px-4 lg:px-6 bg-surface-container-low border-b border-outline-variant flex items-center justify-between gap-4 shrink-0">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center w-full max-w-md">
            <Search className="w-4 h-4 text-outline absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search scans, domains, or investigation IDs"
              placeholder="Search your scans by keyword, domain, or mode..."
              className="w-full pl-9 pr-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </form>

          <div className="flex items-center gap-2.5 shrink-0">
            <NavLink
              to="/notifications"
              className="relative p-2 rounded border border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary-container text-on-primary-container text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>
            <NavLink
              to="/scanner"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 transition-colors"
            >
              <Radar className="w-4 h-4" />
              <span className="hidden sm:inline">New scan</span>
            </NavLink>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
