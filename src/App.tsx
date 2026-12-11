/**
 * PRYORA Personal Finance OS — Master Entry Point
 */

import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Navigation, TabType } from './components/Navigation';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { AccountsView } from './components/AccountsView';
import { BudgetsView } from './components/BudgetsView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { GoalsView } from './components/GoalsView';
import { AnalyticsView } from './components/AnalyticsView';
import { DataHubView } from './components/DataHubView';
import { AuthScreen } from './components/AuthScreen';
import { LandingPageView } from './components/LandingPageView';
import { OnboardingModal } from './components/OnboardingModal';
import { TransactionModal } from './components/TransactionModal';
import { ReceiptViewerModal } from './components/ReceiptViewerModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { FeedbackWidget } from './components/FeedbackWidget';
import { Account, Category, DashboardData, Transaction } from './types';
import { apiRequest, flushOfflineQueue } from './lib/api';
import { safeGetItem, safeSetItem } from './lib/storage';
import { isRunningStandalone } from './hooks/usePWAInstall';
import { Loader2 } from 'lucide-react';

const LAST_VIEW_KEY = 'pryora_last_view';
const LAST_TAB_KEY = 'pryora_last_tab';
const VALID_TABS: TabType[] = [
  'dashboard',
  'transactions',
  'accounts',
  'budgets',
  'subscriptions',
  'goals',
  'analytics',
  'data',
];

const MainApp: React.FC = () => {
  const { user, isLoading, refreshUser, emailVerificationPending } = useAuth();

  // Root view mode:
  // - Standard browser visits start on 'landing'
  // - Installed standalone PWA launches restore the user's last visited screen ('landing' or 'app')
  const [currentView, setCurrentView] = useState<'landing' | 'app' | 'auth'>(() => {
    if (isRunningStandalone()) {
      const savedView = safeGetItem(LAST_VIEW_KEY);
      if (savedView === 'app' || savedView === 'landing') {
        return savedView;
      }
    }
    return 'landing';
  });
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signin');

  // Active OS module tab: always remembers the user's last visited tab
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    const savedTab = safeGetItem(LAST_TAB_KEY) as TabType | null;
    if (savedTab && VALID_TABS.includes(savedTab)) {
      return savedTab;
    }
    return 'dashboard';
  });

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Persist last visited root view ('landing' or 'app')
  useEffect(() => {
    if (currentView === 'landing' || currentView === 'app') {
      safeSetItem(LAST_VIEW_KEY, currentView);
    }
  }, [currentView]);

  // Persist last visited OS tab
  useEffect(() => {
    safeSetItem(LAST_TAB_KEY, activeTab);
  }, [activeTab]);

  // Transaction Modal State
  const [isTxModalOpen, setIsTxModalOpen] = useState<boolean>(false);
  const [txToEdit, setTxToEdit] = useState<Transaction | null>(null);
  const [initialTxData, setInitialTxData] = useState<Partial<Transaction> | undefined>(undefined);

  // Receipt Modal State
  const [receiptTxId, setReceiptTxId] = useState<string | null>(null);
  const [receiptMerchant, setReceiptMerchant] = useState<string>('');

  const loadAllData = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const [dashRes, accRes, catRes] = await Promise.all([
        apiRequest<DashboardData>('/api/analytics/dashboard'),
        apiRequest<{ accounts: Account[] }>('/api/accounts'),
        apiRequest<{ categories: Category[] }>('/api/categories'),
      ]);

      setDashboardData(dashRes);
      setAccounts(accRes.accounts || []);
      setCategories(catRes.categories || []);
    } catch (err: any) {
      console.error('Error loading PRYORA data:', err);
      setDataError(err?.message || 'Could not load your financial workspace.');
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  const syncOfflineAndLoadData = useCallback(async () => {
    await flushOfflineQueue();
    if (user && user.onboarding_completed) {
      await loadAllData();
    }
  }, [user, loadAllData]);

  useEffect(() => {
    if (user && user.onboarding_completed) {
      syncOfflineAndLoadData();
    } else if (!user) {
      setDashboardData(null);
      setAccounts([]);
      setCategories([]);
    }
  }, [user, syncOfflineAndLoadData]);

  // Automatically flush pending offline queue and re-sync ledger when network connectivity is restored
  useEffect(() => {
    const handleNetworkRestored = () => {
      syncOfflineAndLoadData();
    };
    window.addEventListener('pryora:network-restored', handleNetworkRestored);
    return () => {
      window.removeEventListener('pryora:network-restored', handleNetworkRestored);
    };
  }, [syncOfflineAndLoadData]);

  // If user signs in while on auth screen, transition to app
  useEffect(() => {
    if (user && currentView === 'auth' && !emailVerificationPending) {
      setCurrentView('app');
    }
  }, [user, currentView, emailVerificationPending]);

  // Global keyboard shortcut: press 'n' outside inputs to quickly record a transaction
  useEffect(() => {
    if (!user || !user.onboarding_completed || currentView !== 'app') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'n' && !isTxModalOpen && !receiptTxId) {
        e.preventDefault();
        setTxToEdit(null);
        setInitialTxData(undefined);
        setIsTxModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, currentView, isTxModalOpen, receiptTxId]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-slate-950 font-black text-xl flex items-center justify-center tracking-tighter mb-4 shadow-lg shadow-emerald-500/20">
          P
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          <span>Starting PRYORA Ledger...</span>
        </div>
      </div>
    );
  }

  const TAB_LABELS: Record<TabType, string> = {
    dashboard: 'Overview Dashboard',
    transactions: 'Ledger & Transactions',
    accounts: 'Accounts',
    budgets: 'Budgets',
    subscriptions: 'Subscriptions & Bills',
    goals: 'Goals',
    analytics: 'Analytics',
    data: 'Data Hub',
  };

  // 1. Landing Page View (Primary entry point)
  if (currentView === 'landing') {
    return (
      <>
        <LandingPageView
          onLaunchApp={() => {
            if (user) {
              setCurrentView('app');
            } else {
              setAuthInitialMode('signup');
              setCurrentView('auth');
            }
          }}
          onOpenAuth={(mode = 'signin') => {
            if (user) {
              setCurrentView('app');
            } else {
              setAuthInitialMode(mode);
              setCurrentView('auth');
            }
          }}
        />
        <FeedbackWidget screenContext="Landing Page" />
        <OfflineIndicator onRetrySync={syncOfflineAndLoadData} />
      </>
    );
  }

  // 2. Authentication Screen
  if ((currentView === 'auth' && !user) || emailVerificationPending) {
    return (
      <>
        <AuthScreen
          initialMode={authInitialMode}
          onBackToLanding={() => setCurrentView('landing')}
        />
        <FeedbackWidget screenContext={authInitialMode === 'signup' ? 'Create Account' : 'Sign In'} />
        <OfflineIndicator onRetrySync={syncOfflineAndLoadData} />
      </>
    );
  }

  // 3. User unauthenticated in app mode fallback
  if (!user) {
    return (
      <>
        <AuthScreen
          onBackToLanding={() => setCurrentView('landing')}
        />
        <FeedbackWidget screenContext="Sign In" />
      </>
    );
  }

  const hasCompletedOnboarding = Boolean(
    user &&
      (user.onboarding_completed ||
        safeGetItem(`pryora_onboarding_done_${user.email || user.id}`) === '1')
  );

  // Show Onboarding if user hasn't completed setup yet
  if (!hasCompletedOnboarding) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <OnboardingModal
          isOpen={true}
          onCompleted={() => {
            refreshUser();
            loadAllData();
          }}
        />
        <FeedbackWidget screenContext="Quick Setup Onboarding" />
      </div>
    );
  }

  const handleOpenTransactionModal = (initial?: Partial<Transaction>) => {
    setTxToEdit(null);
    setInitialTxData(initial);
    setIsTxModalOpen(true);
  };

  const handleEditTransaction = (tx: Transaction) => {
    setTxToEdit(tx);
    setInitialTxData(undefined);
    setIsTxModalOpen(true);
  };

  const handleViewReceipt = (txId: string, merchant: string) => {
    setReceiptTxId(txId);
    setReceiptMerchant(merchant);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased transition-colors relative selection:bg-emerald-500 selection:text-slate-950">
      {/* Ambient background glows for liquid glass aesthetic */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0 opacity-60 dark:opacity-30" aria-hidden="true">
        <div className="glass-ambient glass-ambient-one absolute -top-40 left-1/2 -translate-x-1/2 w-[760px] h-[420px] bg-gradient-to-tr from-emerald-400/45 via-teal-300/30 to-sky-400/25 rounded-full blur-3xl" />
        <div className="glass-ambient glass-ambient-two absolute top-1/3 -right-20 w-[520px] h-[360px] bg-gradient-to-br from-indigo-400/35 to-fuchsia-400/30 rounded-full blur-3xl" />
        <div className="glass-ambient glass-ambient-three absolute -bottom-48 left-1/4 w-[560px] h-[360px] bg-gradient-to-tr from-cyan-300/30 to-emerald-300/30 rounded-full blur-3xl" />
      </div>

      {/* Navigation Header */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenTransactionModal={() => handleOpenTransactionModal()}
        onNavigateLanding={() => setCurrentView('landing')}
      />

      {/* Main Content Area (extra bottom padding on mobile for floating dock) */}
      <main className="app-content flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-24 lg:pb-12 relative z-10">
        {dataError && (
          <div className="mb-5 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
            <span>{dataError}</span>
            <button
              type="button"
              onClick={loadAllData}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold shrink-0 self-start sm:self-auto"
            >
              Retry
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            data={dashboardData}
            onRefresh={loadAllData}
            onOpenTransactionModal={handleOpenTransactionModal}
            onNavigateTab={setActiveTab}
            onViewReceipt={handleViewReceipt}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsView
            accounts={accounts}
            categories={categories}
            onOpenCreateModal={() => handleOpenTransactionModal()}
            onEditTransaction={handleEditTransaction}
            onViewReceipt={handleViewReceipt}
            onDataChanged={loadAllData}
          />
        )}

        {activeTab === 'accounts' && (
          <AccountsView accounts={accounts} onRefresh={loadAllData} />
        )}

        {activeTab === 'budgets' && (
          <BudgetsView categories={categories} onDataChanged={loadAllData} />
        )}

        {activeTab === 'subscriptions' && (
          <SubscriptionsView
            accounts={accounts}
            categories={categories}
            onDataChanged={loadAllData}
          />
        )}

        {activeTab === 'goals' && (
          <GoalsView onDataChanged={loadAllData} />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView />
        )}

        {activeTab === 'data' && (
          <DataHubView
            accounts={accounts}
            categories={categories}
            onDataChanged={loadAllData}
            onNavigateToLedger={() => setActiveTab('transactions')}
          />
        )}
      </main>

      {/* Transaction Modal (Add / Edit / Split / Receipt) */}
      <TransactionModal
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        onSaved={loadAllData}
        accounts={accounts}
        categories={categories}
        transactionToEdit={txToEdit}
        initialData={initialTxData}
      />

      {/* Receipt Viewer Modal */}
      <ReceiptViewerModal
        transactionId={receiptTxId}
        merchantName={receiptMerchant}
        onClose={() => setReceiptTxId(null)}
      />

      {/* Global Platform Feedback Launcher & Dialog */}
      <FeedbackWidget screenContext={TAB_LABELS[activeTab] || 'Workspace'} hasMobileDock={true} />

      {/* Live Connectivity & Offline Mode Banner */}
      <OfflineIndicator onRetrySync={syncOfflineAndLoadData} />
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
