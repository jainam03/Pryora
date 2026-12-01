/**
 * PRYORA User Onboarding Flow
 * 
 * Clean, friction-free onboarding designed for rapid access to the Expense Tracker.
 * Lets the user choose their base currency and optional starting account,
 * with an instant 1-click skip straight into expense tracking.
 */

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_CURRENCIES } from '../lib/currency';
import {
  ArrowRight,
  Wallet,
  CreditCard,
  Building2,
  Plus,
  Trash2,
  Sparkles,
  Zap,
  CheckCircle,
} from 'lucide-react';

interface AccountDraft {
  name: string;
  type: string;
  balance: string;
  institution?: string;
}

interface OnboardingModalProps {
  isOpen?: boolean;
  onCompleted?: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onCompleted }) => {
  const { user, completeOnboarding } = useAuth();
  const [step, setStep] = useState<number>(1);
  const [currency, setCurrency] = useState<string>(user?.currency || 'INR');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Accounts step state - clean starting accounts for Indian everyday tracking
  const [accounts, setAccounts] = useState<AccountDraft[]>([
    { name: 'Savings Account', type: 'savings', balance: '0', institution: 'Primary Bank' },
    { name: 'UPI / Wallet', type: 'wallet', balance: '0', institution: 'UPI' },
  ]);

  const addAccountRow = (type: string = 'checking', defaultName: string = 'Bank Account') => {
    setAccounts([
      ...accounts,
      { name: defaultName, type, balance: '0', institution: type === 'cash' ? 'Cash' : 'Bank' },
    ]);
  };

  const removeAccountRow = (index: number) => {
    if (accounts.length <= 1) return;
    setAccounts(accounts.filter((_, i) => i !== index));
  };

  const handleFinish = async (useDefaults: boolean = false) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const finalAccounts = useDefaults
        ? [
            { name: 'Bank Account / UPI', type: 'checking', balance: 0, institution: 'Primary Bank' },
            { name: 'Cash Wallet', type: 'cash', balance: 0, institution: 'Cash' },
          ]
        : accounts.map(a => ({
            name: a.name.trim() || 'Main Account',
            type: a.type,
            balance: parseFloat(a.balance) || 0,
            initialBalance: parseFloat(a.balance) || 0,
            institution: a.institution || '',
          }));

      await completeOnboarding({
        currency,
        profile: {
          currency,
          displayName: user?.display_name || 'My Workspace',
        },
        accounts: finalAccounts,
      });

      if (onCompleted) {
        onCompleted();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to complete setup. Please try again.');
      setIsSubmitting(false);
    }
  };

  const currentCurrencyObj = SUPPORTED_CURRENCIES.find(c => c.code === currency) || SUPPORTED_CURRENCIES[0];
  const currentCurrencySymbol = currentCurrencyObj?.symbol || '₹';

  return (
    <div id="onboarding_modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3.5 sm:p-4 overflow-y-auto">
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800/80 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-slate-900 dark:bg-slate-950 text-white px-6 sm:px-8 py-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm flex items-center justify-center tracking-tighter shadow-sm">
              P
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tracking-wider text-white">PRYORA</span>
                <span className="text-[11px] text-slate-400 font-medium">
                  · Quick Setup
                </span>
              </div>
              <h2 className="text-xs sm:text-sm font-medium text-slate-300 mt-0.5">
                {step === 1 ? 'Step 1 of 2: Choose your currency' : 'Step 2 of 2: Set up your everyday accounts'}
              </h2>
            </div>
          </div>

          {/* Friction-Free Skip Button */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleFinish(true)}
            className="text-xs text-slate-400 hover:text-emerald-400 font-semibold px-2.5 py-1.5 rounded-lg hover:bg-slate-800/80 transition-all flex items-center gap-1.5"
            title="Skip setup and start with default accounts"
          >
            <span>Skip Setup</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Step Indicator Bar */}
        <div className="w-full bg-slate-100 dark:bg-slate-800 h-1 flex">
          <div className={`h-full bg-emerald-500 transition-all duration-300 ${step === 1 ? 'w-1/2' : 'w-full'}`} />
        </div>

        {error && (
          <div className="mx-6 sm:mx-8 mt-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
            {error}
          </div>
        )}

        {/* Step 1: Currency Selection */}
        {step === 1 && (
          <div className="p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Which currency do you manage day to day?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                INR (₹) is selected by default. You can change this later from your workspace settings.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {SUPPORTED_CURRENCIES.map(curr => {
                const isSelected = currency === curr.code;
                return (
                  <button
                    key={curr.code}
                    type="button"
                    onClick={() => setCurrency(curr.code)}
                    className={`p-3 rounded-xl border text-left transition-all relative ${
                      isSelected
                        ? 'border-emerald-600 dark:border-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20 text-slate-900 dark:text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {isSelected && (
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 absolute top-2.5 right-2.5" />
                    )}
                    <div className="text-xl font-black text-slate-900 dark:text-white">{curr.symbol}</div>
                    <div className="font-bold text-xs mt-0.5">{curr.code}</div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">{curr.name}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleFinish(true)}
                disabled={isSubmitting}
                className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 py-2 text-center"
              >
                Use defaults & skip
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm"
              >
                Next: Everyday Accounts <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Starting Account Setup */}
        {step === 2 && (
          <div className="p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Where do you usually spend from?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                No bank logins required — just name the accounts you want to track (e.g. HDFC UPI, Cash, or a Credit Card). Leave balances at 0 if you prefer starting fresh.
              </p>
            </div>

            {/* Account List */}
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {accounts.map((acc, index) => (
                <div key={index} className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 shrink-0">
                      {acc.type === 'credit_card' ? (
                        <CreditCard className="w-4 h-4 text-rose-500" />
                      ) : acc.type === 'cash' ? (
                        <Wallet className="w-4 h-4 text-amber-500" />
                      ) : (
                        <Building2 className="w-4 h-4 text-blue-500" />
                      )}
                    </div>
                    <select
                      value={acc.type}
                      onChange={e => {
                        const next = [...accounts];
                        next[index].type = e.target.value;
                        if (e.target.value === 'cash' && next[index].name === 'Bank Account') {
                          next[index].name = 'Cash Wallet';
                        }
                        setAccounts(next);
                      }}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="savings">Savings (Personal)</option>
                      <option value="checking">Current (Business)</option>
                      <option value="wallet">UPI / Wallet / Circle</option>
                      <option value="cash">Cash</option>
                      <option value="credit_card">Credit Card</option>
                    </select>
                  </div>

                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Account Name (e.g. HDFC UPI, SBI Savings, Cash)"
                      value={acc.name}
                      onChange={e => {
                        const next = [...accounts];
                        next[index].name = e.target.value;
                        setAccounts(next);
                      }}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="w-full sm:w-36">
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 font-bold text-xs">
                        {currentCurrencySymbol}
                      </span>
                      <input
                        type="number"
                        step="any"
                        placeholder="0.00"
                        value={acc.balance}
                        onChange={e => {
                          const next = [...accounts];
                          next[index].balance = e.target.value;
                          setAccounts(next);
                        }}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-7 pr-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  {accounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAccountRow(index)}
                      className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 p-1.5 transition-colors self-end sm:self-center"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Quick Add Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Add another:</span>
              <button
                type="button"
                onClick={() => addAccountRow('checking', 'Bank Account')}
                className="text-[11px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Bank
              </button>
              <button
                type="button"
                onClick={() => addAccountRow('credit_card', 'Credit Card')}
                className="text-[11px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Credit Card
              </button>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={isSubmitting}
                className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 py-1.5 text-center"
              >
                Back
              </button>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleFinish(true)}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 px-3 py-2 text-center"
                >
                  Skip & Use Defaults
                </button>
                <button
                  id="btn_finish_onboarding"
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleFinish(false)}
                  className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-md disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Setting up...' : 'Start Tracking Expenses'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
