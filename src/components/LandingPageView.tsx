/**
 * PRYORA — Public Landing Page
 *
 * Strategic Positioning:
 * - Core proposition: "Understand your money. Understand your habits."
 * - Target audience: Students, early-career professionals, and young independent earners in India
 * - Strictly aligned with implemented capabilities and honest architectural & privacy claims
 */

import React, { useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { PWAInstallButton } from './PWAInstallButton';
import { openFeedbackModal } from './FeedbackWidget';
import {
  ArrowRight,
  Search,
  ChevronDown,
  Sun,
  Moon,
  PlayCircle,
  Check,
  FileSpreadsheet,
  Receipt,
  ShieldCheck,
  TrendingUp,
  GraduationCap,
  Briefcase,
  Laptop,
  Lock,
  Database,
  UserCheck,
  Download,
  Sparkles,
  Wallet,
  CalendarClock,
} from 'lucide-react';

interface LandingPageViewProps {
  onLaunchApp: () => void;
  onOpenAuth: (initialMode?: 'signin' | 'signup') => void;
}

const formatInr = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
};

interface SampleTransaction {
  id: string;
  merchant: string;
  category: string;
  account: string;
  amount: string;
  isIncome?: boolean;
  isTransfer?: boolean;
  date: string;
  note: string;
  hasReceipt?: boolean;
}

const SAMPLE_TRANSACTIONS: SampleTransaction[] = [
  {
    id: 'tx-1',
    merchant: 'Monthly Salary Credit',
    category: 'Salary & Stipend',
    account: 'HDFC Bank (UPI)',
    amount: '+₹68,000',
    isIncome: true,
    date: '01 Oct',
    note: 'Direct salary deposit',
  },
  {
    id: 'tx-2',
    merchant: 'Shared Flat Rent',
    category: 'Housing & Rent',
    account: 'HDFC Bank (UPI)',
    amount: '-₹14,500',
    date: '02 Oct',
    note: 'Monthly house rent via UPI',
  },
  {
    id: 'tx-3',
    merchant: 'Zepto Daily Groceries',
    category: 'Groceries & Supplies',
    account: 'HDFC Bank (UPI)',
    amount: '-₹840',
    date: '04 Oct',
    note: 'Fruits, milk, and pantry staples',
    hasReceipt: true,
  },
  {
    id: 'tx-4',
    merchant: 'Swiggy Dinner Order',
    category: 'Food & Dining',
    account: 'ICICI Amazon Pay Card',
    amount: '-₹485',
    date: '05 Oct',
    note: 'Weekday dinner delivery',
    hasReceipt: true,
  },
  {
    id: 'tx-5',
    merchant: 'Namma Metro & Rapido',
    category: 'Commute & Transit',
    account: 'HDFC Bank (UPI)',
    amount: '-₹310',
    date: '06 Oct',
    note: 'Office commute & card recharge',
  },
  {
    id: 'tx-6',
    merchant: 'Airtel Xstream Fiber',
    category: 'Utilities & Bills',
    account: 'HDFC Bank (UPI)',
    amount: '-₹999',
    date: '07 Oct',
    note: 'Monthly home broadband',
  },
  {
    id: 'tx-7',
    merchant: 'Emergency Fund Transfer',
    category: 'Internal Transfer',
    account: 'HDFC Bank → SBI Savings',
    amount: '₹10,000',
    isTransfer: true,
    date: '08 Oct',
    note: 'Monthly goal allocation (excluded from expenses)',
  },
];

interface FaqItem {
  id: string;
  category: 'getting-started' | 'privacy' | 'features';
  q: string;
  a: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'what-is-pryora',
    category: 'getting-started',
    q: 'What is PRYORA, and who is it for?',
    a: 'PRYORA helps students, early-career professionals, and independent earners in India track money, build budgets, and understand their spending habits.',
  },
  {
    id: 'is-it-free',
    category: 'getting-started',
    q: 'Is PRYORA free to use?',
    a: 'Yes. All personal finance tracking, budgeting, and statement import features are free to use.',
  },
  {
    id: 'bank-connections',
    category: 'privacy',
    q: 'Do I need to connect my bank or grant SMS access?',
    a: 'No. Add entries yourself or import Excel/CSV statements. PRYORA never asks for bank passwords, UPI PINs, or SMS permissions.',
  },
  {
    id: 'excel-csv-import',
    category: 'features',
    q: 'Can I import Excel or CSV bank statements?',
    a: 'Yes. Use the guided import wizard for .xlsx, .xls, and .csv files, map columns, skip duplicates, and attach receipt images.',
  },
  {
    id: 'data-storage-security',
    category: 'privacy',
    q: 'Where is my financial data stored?',
    a: 'Your records live in an account-isolated database. Browser storage only holds preferences and a user-scoped offline queue that clears on sign-out.',
  },
  {
    id: 'ai-scope',
    category: 'features',
    q: 'Does PRYORA use AI or give investment advice?',
    a: 'PRYORA can optionally suggest transaction categories using keyword rules or Gemini when enabled. It does not provide investment, tax, or credit advice.',
  },
  {
    id: 'export-and-delete',
    category: 'privacy',
    q: 'Can I export my data or delete my account anytime?',
    a: 'Yes. Export your full ledger as CSV, Excel, or JSON, or permanently delete your account from the Data Hub.',
  },
  {
    id: 'mobile-offline',
    category: 'features',
    q: 'Does PRYORA work on mobile and offline?',
    a: 'Yes. Use it in any mobile browser or install it as a PWA. Supported offline entries automatically sync when you reconnect.',
  },
];

const QUICK_SEARCH_CHIPS = ['Swiggy', 'UPI', 'Receipt', 'HDFC'];

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  onLaunchApp,
  onOpenAuth,
}) => {
  const { user, loginDemo } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [activePreviewTab, setActivePreviewTab] = useState<
    'dashboard' | 'transactions' | 'budgets' | 'goals'
  >('dashboard');

  const [ledgerSearch, setLedgerSearch] = useState<string>('');

  const [goalTarget, setGoalTarget] = useState<number>(30000);
  const [goalSaved, setGoalSaved] = useState<number>(6000);
  const [goalMonthly, setGoalMonthly] = useState<number>(4000);

  const [faqFilter, setFaqFilter] = useState<'all' | 'getting-started' | 'privacy' | 'features'>('all');
  const [expandedFaq, setExpandedFaq] = useState<string | null>('what-is-pryora');
  const [demoLoading, setDemoLoading] = useState<boolean>(false);

  const handleLaunchDemo = async () => {
    try {
      setDemoLoading(true);
      await loginDemo();
      onLaunchApp();
    } catch (err) {
      console.error('Failed to launch demo workspace:', err);
      onOpenAuth('signin');
    } finally {
      setDemoLoading(false);
    }
  };

  const handlePrimaryStart = () => {
    if (user) {
      onLaunchApp();
    } else {
      onOpenAuth('signup');
    }
  };

  const filteredTransactions = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return SAMPLE_TRANSACTIONS;
    return SAMPLE_TRANSACTIONS.filter(
      (tx) =>
        tx.merchant.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.account.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        (q === 'receipt' && tx.hasReceipt)
    );
  }, [ledgerSearch]);

  const effectiveSaved = Math.min(goalSaved, goalTarget);
  const remainingNeeded = Math.max(0, goalTarget - effectiveSaved);
  const monthsToGoal =
    remainingNeeded === 0 ? 0 : goalMonthly > 0 ? Math.ceil(remainingNeeded / goalMonthly) : 0;
  const progressPercent =
    goalTarget > 0 ? Math.min(100, Math.round((effectiveSaved / goalTarget) * 100)) : 0;

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (progressPercent / 100) * ringCircumference;

  const estimatedCompletionLabel = useMemo(() => {
    if (remainingNeeded === 0) return 'Target reached';
    if (monthsToGoal <= 0) return 'Set a monthly amount';
    const targetDate = new Date();
    targetDate.setMonth(targetDate.getMonth() + monthsToGoal);
    return targetDate.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  }, [remainingNeeded, monthsToGoal]);

  const visibleFaqs = useMemo(
    () => FAQ_ITEMS.filter((item) => faqFilter === 'all' || item.category === faqFilter),
    [faqFilter]
  );

  return (
    <div className="pryora-landing min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased transition-colors selection:bg-emerald-500 selection:text-slate-950">
      {/* ========================================================
          STICKY GLASS NAVIGATION
         ======================================================== */}
      <header className="sticky top-0 z-50 bg-slate-50/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-lg"
            aria-label="PRYORA Home"
          >
            <span className="w-8 h-8 rounded-xl bg-emerald-500 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center tracking-tight shadow-sm shadow-emerald-500/25">
              P
            </span>
            <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-white">
              PRYORA
            </span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a href="#preview" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Product
            </a>
            <a href="#features" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Capabilities
            </a>
            <a href="#privacy" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Privacy
            </a>
            <a href="#faq" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 shrink-0"
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {!user && (
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="hidden sm:inline-flex text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white px-2.5 py-2 transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}

            <button
              type="button"
              onClick={handlePrimaryStart}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm px-3.5 sm:px-4 py-2 rounded-xl inline-flex items-center gap-1.5 transition-all shadow-sm shadow-emerald-500/20 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <span>{user ? 'Open App' : 'Get Started'}</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* ========================================================
            SECTION 1 — FOCUSED HERO & INTERACTIVE PRODUCT PREVIEW
           ======================================================== */}
        <section className="pt-10 pb-14 sm:pt-16 sm:pb-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-landing-enter max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Personal Finance OS · Built for India</span>
            </div>

            <h1
              className="font-display font-bold tracking-tight text-slate-950 dark:text-white mb-4"
              style={{
                fontSize: 'clamp(2.15rem, 5vw, 3.75rem)',
                lineHeight: 1.06,
                letterSpacing: '-0.035em',
                textWrap: 'balance',
              }}
            >
              Understand your money.{' '}
              <span className="text-emerald-600 dark:text-emerald-400">Understand your habits.</span>
            </h1>

            <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mx-auto mb-7">
              Track everyday UPI, card, and cash spending—spot patterns early without sharing bank
              passwords.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-5">
              <button
                type="button"
                onClick={handlePrimaryStart}
                className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-6 py-3 rounded-xl inline-flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-500/20 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <span>{user ? 'Go to Dashboard' : 'Start Free'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleLaunchDemo}
                disabled={demoLoading}
                className="w-full sm:w-auto bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 font-semibold text-sm px-6 py-3 rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-60"
              >
                <PlayCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{demoLoading ? 'Opening Demo...' : 'Try Live Demo'}</span>
              </button>

              <PWAInstallButton variant="hero" />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                No bank passwords
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                Excel & CSV import
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                Export or delete anytime
              </span>
            </div>
          </div>

          {/* ========================================================
              INTERACTIVE 4-TAB PRODUCT PREVIEW (Realistic INR Data)
             ======================================================== */}
          <div
            id="preview"
            className="landing-preview animate-landing-enter-delayed mt-10 sm:mt-12 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden"
          >
            {/* Preview Toolbar */}
            <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span>Interactive preview · Monthly INR workspace</span>
              </div>

              <div
                role="tablist"
                aria-label="PRYORA product preview views"
                className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl overflow-x-auto no-scrollbar"
              >
                {(
                  [
                    { id: 'dashboard', label: 'Dashboard' },
                    { id: 'transactions', label: 'Transactions' },
                    { id: 'budgets', label: 'Budgets' },
                    { id: 'goals', label: 'Goals & Bills' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activePreviewTab === tab.id}
                    onClick={() => setActivePreviewTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      activePreviewTab === tab.id
                        ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Preview Content */}
            <div className="p-4 sm:p-7">
              {activePreviewTab === 'dashboard' && (
                <div key="dashboard" className="animate-tab-panel space-y-6">
                  {/* Top Summary Metrics + Mini Sparkline */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                    <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/80">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Total Net Balance
                      </p>
                      <p className="text-2xl sm:text-3xl font-display font-bold text-slate-950 dark:text-white font-mono tabular-nums tracking-tight">
                        ₹1,14,650
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1.5 inline-flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                        <span>HDFC, SBI & Cash</span>
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/80">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Monthly Inflow
                      </p>
                      <p className="text-2xl sm:text-3xl font-display font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums tracking-tight">
                        +₹68,000
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        Salary & freelance credits
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Monthly Outflow
                        </p>
                        <p className="text-2xl sm:text-3xl font-display font-bold text-slate-950 dark:text-white font-mono tabular-nums tracking-tight">
                          ₹36,420
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                          Savings rate:{' '}
                          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            46.4%
                          </span>
                        </p>
                      </div>
                      {/* Mini SVG Cashflow Sparkline */}
                      <svg
                        viewBox="0 0 80 36"
                        className="w-20 h-9 shrink-0 text-emerald-500 hidden sm:block"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M2 28 L16 22 L30 25 L46 14 L62 17 L78 6 L78 36 L2 36 Z"
                          fill="url(#sparkFill)"
                        />
                        <path
                          d="M2 28 L16 22 L30 25 L46 14 L62 17 L78 6"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </div>

                  {/* Habit Observation + Recent Activity Split */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
                    <div className="lg:col-span-5 space-y-3">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Patterns spotted
                      </h3>
                      <div className="space-y-2.5 text-sm">
                        <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40">
                          <p className="font-medium text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                            Dining is 24% of variable spend
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            ₹5,400 across 11 orders · ₹1,600 left in cap
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                          <p className="font-medium text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                            Fixed rent & bills stay predictable
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            ₹16,499 committed (24.3% of income)
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/40">
                          <p className="font-medium text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                            Savings transfers excluded from spend
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            ₹10,000 to SBI Savings keeps cash flow accurate
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-7">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          Recent ledger entries
                        </h3>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Reconciled
                        </span>
                      </div>
                      <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                        {SAMPLE_TRANSACTIONS.slice(0, 4).map((tx) => (
                          <div
                            key={tx.id}
                            className="py-3 flex items-center justify-between gap-4 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 dark:text-white truncate">
                                {tx.merchant}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {tx.category} · {tx.account} · {tx.date}
                              </p>
                            </div>
                            <span
                              className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                                tx.isIncome
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {tx.amount}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePreviewTab === 'transactions' && (
                <div
                  key="transactions"
                  className="animate-tab-panel grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-start"
                >
                  <div className="space-y-4">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      Fast entry, splits & statement import
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Log UPI, card, or cash spends in seconds. Built-in rules recognise Indian
                      merchants—Swiggy, Zepto, Metro, Airtel—and suggest categories automatically.
                    </p>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-1 text-sm">
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-300">Statement wizard</span>
                        <span className="text-xs font-mono font-medium text-slate-900 dark:text-slate-100">
                          .xlsx, .xls, .csv
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-300">Split entries</span>
                        <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          Paise-level allocation
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <span className="text-slate-600 dark:text-slate-300">Receipts</span>
                        <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          JPG, PNG, WebP (10MB)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-sm">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        New expense preview
                      </span>
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Auto-categorized
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
                          Merchant or narration
                        </span>
                        <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-medium text-slate-900 dark:text-white truncate">
                          UPI / ZEPTO MARKETPLACE
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
                            Suggested category
                          </span>
                          <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 font-medium text-emerald-800 dark:text-emerald-300 truncate">
                            Groceries & Supplies
                          </div>
                        </div>
                        <div>
                          <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
                            Amount
                          </span>
                          <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                            ₹840.00
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Receipt className="w-3.5 h-3.5" />
                          zepto_bill_oct04.jpg
                        </span>
                        <span>HDFC Bank (UPI)</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activePreviewTab === 'budgets' && (
                <div key="budgets" className="animate-tab-panel space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        Monthly spending pacing
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Category caps tracked live, including split transactions
                      </p>
                    </div>
                    <div className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      ₹12,898 / ₹18,000 planned
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {[
                      {
                        name: 'Food & Dining',
                        spent: 5400,
                        limit: 7000,
                        pct: 77,
                        status: 'Nearing limit · ₹1,600 left',
                        barClass: 'bg-amber-500',
                      },
                      {
                        name: 'Groceries & Supplies',
                        spent: 4250,
                        limit: 6000,
                        pct: 71,
                        status: 'On pace · ₹1,750 left',
                        barClass: 'bg-emerald-500',
                      },
                      {
                        name: 'Commute & Transit',
                        spent: 2100,
                        limit: 3500,
                        pct: 60,
                        status: 'Within pace · ₹1,400 left',
                        barClass: 'bg-emerald-500',
                      },
                      {
                        name: 'Subscriptions & OTT',
                        spent: 1148,
                        limit: 1500,
                        pct: 77,
                        status: 'Renewals tracked · ₹352 left',
                        barClass: 'bg-emerald-500',
                      },
                    ].map((b) => (
                      <div
                        key={b.name}
                        className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 space-y-2"
                      >
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="font-medium text-slate-900 dark:text-white">{b.name}</span>
                          <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                            {formatInr(b.spent)} / {formatInr(b.limit)}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full animate-bar-grow ${b.barClass}`}
                            style={{ width: `${b.pct}%` }}
                          />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{b.status}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePreviewTab === 'goals' && (
                <div key="goals" className="animate-tab-panel grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Upcoming bills & subscriptions
                    </h3>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-sm">
                      {[
                        { name: 'Shared Flat Rent', due: '1st of every month', amount: '₹14,500' },
                        { name: 'Airtel Xstream Fiber', due: 'Due in 6 days', amount: '₹999' },
                        { name: 'BESCOM Electricity', due: 'Monthly estimate', amount: '₹1,050' },
                        { name: 'Spotify & OTT Bundle', due: 'Auto-reminder', amount: '₹449' },
                      ].map((item) => (
                        <div key={item.name} className="py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-white truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{item.due}</p>
                          </div>
                          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
                            {item.amount}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Active savings goals
                    </h3>
                    <div className="space-y-4">
                      {[
                        {
                          title: 'Emergency Fund (3 months)',
                          saved: 65000,
                          target: 150000,
                          pct: 43,
                          note: '₹10,000/mo pace',
                        },
                        {
                          title: 'Laptop Upgrade',
                          saved: 28000,
                          target: 75000,
                          pct: 37,
                          note: 'On track',
                        },
                        {
                          title: 'Year-End Travel Fund',
                          saved: 16500,
                          target: 25000,
                          pct: 66,
                          note: '₹8,500 remaining',
                        },
                      ].map((g) => (
                        <div key={g.title} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="font-medium text-slate-900 dark:text-white">{g.title}</span>
                            <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                              {formatInr(g.saved)} / {formatInr(g.target)}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full animate-bar-grow"
                              style={{ width: `${g.pct}%` }}
                            />
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {g.pct}% funded · {g.note}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ========================================================
            SECTION 2 — WHO PRYORA IS BUILT FOR
           ======================================================== */}
        <section className="py-14 sm:py-20 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/40">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
                Who PRYORA is built for
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Clarity from your first stipend to your fifth salary.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
              {[
                {
                  icon: GraduationCap,
                  title: 'Students & young adults',
                  desc: 'Track allowances, stipends, hostel costs, and everyday UPI spending in one clear view.',
                },
                {
                  icon: Briefcase,
                  title: 'Early-career professionals',
                  desc: 'See how salary splits across rent, dining, recurring bills, and monthly savings.',
                },
                {
                  icon: Laptop,
                  title: 'Freelancers & earners',
                  desc: 'Organise variable client income alongside personal expenses and imported statements.',
                },
              ].map((persona) => {
                const Icon = persona.icon;
                return (
                  <div
                    key={persona.title}
                    className="p-6 rounded-2xl bg-slate-50/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500/40 transition-all"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-950 dark:text-white mb-1.5">
                      {persona.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {persona.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ========================================================
            SECTION 3 — CAPABILITIES BENTO
           ======================================================== */}
        <section id="features" className="py-14 sm:py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
              Capabilities
            </p>
            <h2
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white mb-2"
              style={{ textWrap: 'balance' }}
            >
              One connected ledger for daily spends and goals.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Practical tools for what you earn, spend, and save.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {/* Card 1 (Span 2): Interactive Ledger Search */}
            <div className="md:col-span-2 p-6 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    01 · Searchable Ledger
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_SEARCH_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setLedgerSearch(ledgerSearch === chip ? '' : chip)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                          ledgerSearch.toLowerCase() === chip.toLowerCase()
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white mb-3">
                  Find any spend by merchant, category, or account.
                </h3>

                <div className="relative mb-3">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Try 'Swiggy', 'UPI', or 'Receipt'..."
                    aria-label="Filter sample ledger entries"
                    className="w-full pl-10 pr-16 py-2.5 bg-slate-50 dark:bg-slate-950 rounded-xl text-sm border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                  {ledgerSearch && (
                    <button
                      type="button"
                      onClick={() => setLedgerSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 max-h-48 overflow-y-auto">
                  {filteredTransactions.length > 0 ? (
                    filteredTransactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="py-2.5 flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-white truncate">
                            {tx.merchant}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {tx.category} · {tx.account}
                            {tx.hasReceipt ? ' · Receipt' : ''}
                          </p>
                        </div>
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                            tx.isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : tx.isTransfer
                                ? 'text-slate-500 dark:text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {tx.amount}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                      No sample entries match "{ledgerSearch}".
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Card 2: Spending Insights with Mini Visual Bar */}
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between gap-5">
              <div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 block mb-2">
                  02 · Spending Insights
                </span>
                <h3 className="text-lg font-bold text-slate-950 dark:text-white mb-1.5">
                  See where money goes.
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Review category breakdowns and savings rate—internal transfers stay excluded.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 space-y-2">
                <div className="flex justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>Top Categories</span>
                  <span className="font-mono">Oct</span>
                </div>
                <div className="flex h-2.5 w-full rounded-full overflow-hidden gap-0.5">
                  <div className="bg-emerald-500 w-[44%]" title="Housing" />
                  <div className="bg-teal-400 w-[26%]" title="Groceries" />
                  <div className="bg-amber-400 w-[18%]" title="Dining" />
                  <div className="bg-slate-400 w-[12%]" title="Transit" />
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" /> Rent
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-teal-400" /> Groceries
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-amber-400" /> Dining
                  </span>
                </div>
              </div>
            </div>

            {/* Card 3: Multi-Account Organiser */}
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 block mb-2">
                  03 · Multiple Accounts
                </span>
                <h3 className="text-lg font-bold text-slate-950 dark:text-white mb-1.5">
                  All accounts together
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Track bank, UPI, cash, wallets, investments, and credit cards in one place.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['HDFC UPI', 'SBI Savings', 'ICICI Card', 'Cash'].map((acc) => (
                  <span
                    key={acc}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    <Wallet className="w-3 h-3 text-emerald-500" />
                    {acc}
                  </span>
                ))}
              </div>
            </div>

            {/* Card 4: Monthly Budgets */}
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 block mb-2">
                  04 · Monthly Budgets
                </span>
                <h3 className="text-lg font-bold text-slate-950 dark:text-white mb-1.5">
                  Pacing before month-end
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Set category limits and split single bills across multiple categories.
                </p>
              </div>
              <div className="space-y-2">
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full w-3/4 bg-emerald-500 rounded-full" />
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full w-4/5 bg-amber-500 rounded-full" />
                </div>
              </div>
            </div>

            {/* Card 5: Goals & Subscriptions */}
            <div className="p-6 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 block mb-2">
                  05 · Goals & Bills
                </span>
                <h3 className="text-lg font-bold text-slate-950 dark:text-white mb-1.5">
                  Commitments & milestones
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Stay ahead of recurring renewals alongside your savings targets.
                </p>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                  <CalendarClock className="w-3.5 h-3.5 text-emerald-500" />
                  Fiber Bill · 6d left
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">₹999</span>
              </div>
            </div>

            {/* Card 6 (Span 3): Excel/CSV Statement Importer & Receipts */}
            <div className="md:col-span-3 p-6 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1.5 inline-flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>06 · Statement Import & Receipts</span>
                </p>
                <h3 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white mb-1.5">
                  Bring your existing bank statements.
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Upload Excel or CSV files, review rows, skip duplicates, and attach receipt photos.
                </p>
              </div>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={handlePrimaryStart}
                  className="w-full lg:w-auto bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm px-5 py-3 rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>Try Statement Import</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
            SECTION 4 — INTERACTIVE GOAL MILESTONE PLANNER (INR)
           ======================================================== */}
        <section id="goals-planner" className="py-12 sm:py-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-6 sm:p-10 rounded-3xl bg-slate-900 dark:bg-slate-900 text-white border border-slate-800 shadow-xl">
            <div className="max-w-2xl mb-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-2">
                Interactive goal planner
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2"
                style={{ textWrap: 'balance' }}
              >
                See how steady monthly habits reach a real milestone.
              </h2>
              <p className="text-sm text-slate-300">
                Adjust target, current savings, and monthly contribution to preview your timeline.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Sliders */}
              <div className="lg:col-span-7 space-y-6">
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <label htmlFor="goal-target-slider" className="font-medium text-slate-200">
                      Goal target
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {formatInr(goalTarget)}
                    </span>
                  </div>
                  <input
                    id="goal-target-slider"
                    type="range"
                    min={5000}
                    max={500000}
                    step={5000}
                    value={goalTarget}
                    onChange={(e) => {
                      const nextTarget = Number(e.target.value);
                      setGoalTarget(nextTarget);
                      if (goalSaved > nextTarget) {
                        setGoalSaved(nextTarget);
                      }
                    }}
                    className="w-full pryora-range"
                  />
                  <div className="flex justify-between text-xs text-slate-400 font-mono mt-1.5">
                    <span>₹5,000</span>
                    <span>₹5,00,000</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <label htmlFor="goal-saved-slider" className="font-medium text-slate-200">
                      Saved so far
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {formatInr(effectiveSaved)}
                    </span>
                  </div>
                  <input
                    id="goal-saved-slider"
                    type="range"
                    min={0}
                    max={goalTarget}
                    step={1000}
                    value={effectiveSaved}
                    onChange={(e) => setGoalSaved(Number(e.target.value))}
                    className="w-full pryora-range"
                  />
                  <div className="flex justify-between text-xs text-slate-400 font-mono mt-1.5">
                    <span>₹0</span>
                    <span>{formatInr(goalTarget)}</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <label htmlFor="goal-monthly-slider" className="font-medium text-slate-200">
                      Monthly contribution
                    </label>
                    <span className="font-mono font-semibold tabular-nums text-emerald-400">
                      {formatInr(goalMonthly)} / mo
                    </span>
                  </div>
                  <input
                    id="goal-monthly-slider"
                    type="range"
                    min={500}
                    max={50000}
                    step={500}
                    value={goalMonthly}
                    onChange={(e) => setGoalMonthly(Number(e.target.value))}
                    className="w-full pryora-range"
                  />
                  <div className="flex justify-between text-xs text-slate-400 font-mono mt-1.5">
                    <span>₹500</span>
                    <span>₹50,000</span>
                  </div>
                </div>
              </div>

              {/* Calculated Output with SVG Ring */}
              <div className="lg:col-span-5 lg:border-l lg:border-slate-800 lg:pl-8 space-y-5">
                <div className="flex items-center gap-5">
                  <div className="relative w-24 h-24 shrink-0">
                    <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                      <circle
                        cx="50"
                        cy="50"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(148,163,184,0.2)"
                        strokeWidth="8"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r={ringRadius}
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringDashOffset}
                        className="transition-all duration-300 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="font-mono text-base font-bold text-white tabular-nums">
                        {progressPercent}%
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-400 mb-0.5">Estimated completion</p>
                    <p className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                      {estimatedCompletionLabel}
                    </p>
                    <p className="text-xs text-emerald-400 font-medium mt-1 font-mono tabular-nums">
                      {remainingNeeded === 0
                        ? '100% funded'
                        : `${monthsToGoal} ${monthsToGoal === 1 ? 'month' : 'months'} to go`}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-400 block mb-0.5">Remaining</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-white">
                      {formatInr(remainingNeeded)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Target</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-white">
                      {formatInr(goalTarget)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePrimaryStart}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-5 py-3 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Track This Goal in PRYORA</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================
            SECTION 5 — HONEST PRIVACY & DATA ARCHITECTURE
           ======================================================== */}
        <section
          id="privacy"
          className="py-14 sm:py-20 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/40"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Privacy & data handling</span>
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Clear about how your data is stored and protected.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {[
                {
                  icon: Lock,
                  title: 'No bank logins or SMS reading',
                  desc: 'Never share net-banking passwords, UPI PINs, or SMS access. Log entries yourself or import statements.',
                },
                {
                  icon: Database,
                  title: 'Account-isolated storage',
                  desc: 'Records live in your isolated account. Local browser storage only keeps preferences and a scoped offline queue.',
                },
                {
                  icon: UserCheck,
                  title: 'Verified sign-in & honest categorization',
                  desc: 'Sign in with email or Google. Category suggestions help sort entries—no investment advice.',
                },
                {
                  icon: Download,
                  title: 'Export or delete anytime',
                  desc: 'Download CSV, Excel, or JSON backups, or permanently delete your account from the Data Hub.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-6 rounded-2xl bg-slate-50/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 flex items-start gap-4 hover:border-emerald-500/40 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-slate-950 dark:text-white mb-1">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ========================================================
            SECTION 6 — FILTERABLE FAQ
           ======================================================== */}
        <section id="faq" className="py-14 sm:py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
              FAQ
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white mb-5"
              style={{ textWrap: 'balance' }}
            >
              Straight answers about PRYORA.
            </h2>

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto no-scrollbar max-w-full w-fit">
              {(
                [
                  { id: 'all', label: `All (${FAQ_ITEMS.length})` },
                  { id: 'getting-started', label: 'Getting Started' },
                  { id: 'privacy', label: 'Privacy & Data' },
                  { id: 'features', label: 'Features' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFaqFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    faqFilter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
            {visibleFaqs.map((item) => {
              const isOpen = expandedFaq === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedFaq(isOpen ? null : item.id)}
                    className="w-full py-4 sm:py-5 text-left flex items-center justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-md"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-950 dark:text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-emerald-600 dark:text-emerald-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-4 sm:pb-5 pr-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed animate-tab-panel">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ========================================================
            SECTION 7 — FINAL CONVERSION
           ======================================================== */}
        <section className="py-14 sm:py-20 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/40">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white mb-3"
              style={{ textWrap: 'balance' }}
            >
              Your financial habits deserve a closer look.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-lg mx-auto mb-7">
              Try PRYORA in seconds and help shape what comes next.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={handlePrimaryStart}
                className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm px-6 py-3 rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-md shadow-emerald-500/20"
              >
                <span>{user ? 'Go to Dashboard' : 'Explore PRYORA'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleLaunchDemo}
                disabled={demoLoading}
                className="w-full sm:w-auto bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 font-semibold text-sm px-6 py-3 rounded-xl inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <span>{demoLoading ? 'Opening Demo...' : 'Try the Demo'}</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ========================================================
          QUIET FOOTER
         ======================================================== */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 py-8 sm:py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-emerald-500 text-slate-950 font-display font-extrabold text-xs flex items-center justify-center">
                P
              </span>
              <span className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white">
                PRYORA
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">· Personal Finance OS</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
              Personal finance tracking and spending visibility tool. Does not provide regulated
              investment, tax, or credit advice.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600 dark:text-slate-400">
            <a href="#preview" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Product
            </a>
            <a href="#features" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Capabilities
            </a>
            <a href="#privacy" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Privacy
            </a>
            <a href="#faq" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              FAQ
            </a>
            <button
              type="button"
              onClick={openFeedbackModal}
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
            >
              Send Feedback
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
