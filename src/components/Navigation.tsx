/**
 * PRYORA Liquid Glass Navigation Bar & Mobile Dock
 * 
 * Features:
 * - Liquid glass frosted header with backdrop blur
 * - Integrated Light / Dark / System theme toggle
 * - Responsive desktop tab bar
 * - Mobile bottom dock with quick actions & "More" sheet
 * - High-contrast accessible typography
 */

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PWAInstallButton } from './PWAInstallButton';
import { AccountSettingsModal } from './AccountSettingsModal';
import {
  LayoutDashboard,
  ReceiptText,
  Landmark,
  PieChart,
  CalendarClock,
  Target,
  BarChart3,
  Database,
  Plus,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Home,
  Settings,
} from 'lucide-react';

export type TabType = 
  | 'dashboard' 
  | 'transactions' 
  | 'accounts' 
  | 'budgets' 
  | 'subscriptions' 
  | 'goals' 
  | 'analytics' 
  | 'data';

interface NavigationProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  onOpenTransactionModal: () => void;
  onNavigateLanding?: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  setActiveTab,
  onOpenTransactionModal,
  onNavigateLanding,
}) => {
  const { user, logout, isDemoUser } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);

  const primaryNavItems: Array<{ id: TabType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'transactions', label: 'Transactions', icon: ReceiptText },
    { id: 'accounts', label: 'Accounts', icon: Landmark },
    { id: 'budgets', label: 'Budgets', icon: PieChart },
  ];

  const secondaryNavItems: Array<{ id: TabType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'subscriptions', label: 'Subscriptions', icon: CalendarClock },
    { id: 'goals', label: 'Goals', icon: Target },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'data', label: 'Data Hub', icon: Database },
  ];

  const allNavItems = [...primaryNavItems, ...secondaryNavItems];

  const handleTabSelect = (tab: TabType) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Top Header Bar */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/90 transition-colors">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 xl:gap-5 h-16">
            {/* Left: Brand Logo */}
            <button
              type="button"
              onClick={() => handleTabSelect('dashboard')}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg group shrink-0 whitespace-nowrap"
            >
              <span className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center tracking-tight shadow-xs shadow-emerald-500/20">
                P
              </span>
              <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white">
                PRYORA
              </span>
            </button>

            {/* Center: Desktop Navigation Rail (visible from lg+ so tablets/laptops 1024px+ have direct tab access) */}
            <nav
              aria-label="Workspace navigation"
              className="hidden lg:flex items-center gap-0.5 p-1 bg-slate-100/90 dark:bg-slate-900/90 rounded-xl border border-slate-200/80 dark:border-slate-800 min-w-0 overflow-x-auto no-scrollbar"
            >
              {allNavItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`nav_tab_${item.id}`}
                    type="button"
                    onClick={() => handleTabSelect(item.id)}
                    className={`px-2 xl:px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Right Header Actions — strictly single-line, zero cramping */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Quick Record Button */}
              <button
                id="btn_header_add_transaction"
                type="button"
                onClick={onOpenTransactionModal}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 active:scale-[0.98]"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                <span className="hidden sm:inline 2xl:hidden">Expense</span>
                <span className="hidden 2xl:inline">Log Expense</span>
              </button>

              {/* Install PWA Button (Desktop Header) */}
              <div className="hidden xl:block shrink-0">
                <PWAInstallButton variant="header" />
              </div>

              {/* Light / Dark Mode Toggle */}
              <button
                id="btn_theme_toggle"
                type="button"
                onClick={toggleTheme}
                title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
                aria-label="Toggle light and dark mode"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-slate-100/80 dark:bg-slate-900 hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800 transition-colors shrink-0"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" />
                )}
              </button>

              {/* Home Page Icon Button (Desktop) */}
              {onNavigateLanding && (
                <button
                  type="button"
                  onClick={onNavigateLanding}
                  title="PRYORA Home Page"
                  aria-label="PRYORA Home Page"
                  className="hidden lg:inline-flex w-9 h-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  <Home className="w-4 h-4" />
                </button>
              )}

              {isDemoUser && (
                <span
                  title="Viewing the shared Demo Workspace with sample INR data."
                  className="hidden xl:inline-flex items-center px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Demo
                </span>
              )}

              {/* User Profile & Sign Out */}
              <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(true)}
                  title="Account & Security Settings"
                  className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-right"
                >
                  <div className="flex flex-col items-end leading-tight">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[104px]">
                      {user?.display_name || user?.email}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {user?.currency || 'INR'}
                    </span>
                  </div>
                  <Settings className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                </button>

                <button
                  id="btn_logout"
                  type="button"
                  onClick={logout}
                  title="Sign out of PRYORA"
                  aria-label="Sign out of PRYORA"
                  className="w-9 h-9 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>

              {/* Mobile Menu Toggle Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800 shrink-0"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Slide-Out / Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-slate-950/95 backdrop-blur-2xl px-4 py-4 space-y-3 animate-tab-panel shadow-xl">
            <div className="grid grid-cols-2 gap-2">
              {allNavItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabSelect(item.id)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-emerald-500/20 dark:text-emerald-400 dark:border dark:border-emerald-500/30'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Mobile Install App CTA */}
            <div>
              <PWAInstallButton variant="mobile-menu" />
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAccountModalOpen(true);
                }}
                className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-slate-500" />
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
                  {user?.display_name || user?.email}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  ({user?.currency || 'INR'})
                </span>
              </button>
              <div className="flex items-center gap-2">
                {onNavigateLanding && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateLanding();
                    }}
                    className="text-slate-600 dark:text-slate-400 font-semibold py-1 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Home Page
                  </button>
                )}
                <button
                  type="button"
                  onClick={logout}
                  className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Floating Bottom Dock (Quick thumb access on mobile phones) */}
      <nav aria-label="Mobile navigation" className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-18px_rgba(15,23,42,.35)]">
        <div className="flex items-center justify-around max-w-md mx-auto">
          {primaryNavItems.slice(0, 2).map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabSelect(item.id)}
                className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-1 px-1 rounded-xl transition-all ${
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400 font-bold scale-105'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="max-w-full truncate text-[10px] tracking-tight">
                  {item.id === 'transactions' ? 'Ledger' : item.label}
                </span>
              </button>
            );
          })}

          {/* Center Floating Plus Button for Instant Mobile Logging */}
          <button
            type="button"
            onClick={onOpenTransactionModal}
            className="w-11 h-11 -mt-5 mx-1 shrink-0 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/30 active:scale-95 transition-all"
            aria-label="Log new expense"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>

          {primaryNavItems.slice(2, 4).map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabSelect(item.id)}
                className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-1 px-1 rounded-xl transition-all ${
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400 font-bold scale-105'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="max-w-full truncate text-[10px] tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <AccountSettingsModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
      />
    </>
  );
};
