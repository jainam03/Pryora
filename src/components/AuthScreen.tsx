/**
 * PRYORA Authentication Screen
 *
 * Supports:
 * - Google Sign-In (verified via Firebase ID token)
 * - Email & password account creation and sign-in
 * - Instant guest workspace (ephemeral, no email takeover)
 * - Live Demo Sandbox with sample Indian personal finance data
 */

import React, { useState, useEffect } from 'react';
import { useAuth, mapAuthError } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  Mail,
  User as UserIcon,
  ShieldCheck,
  PlayCircle,
  Zap,
  Sun,
  Moon,
  Eye,
  EyeOff,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';

interface AuthScreenProps {
  onBackToLanding?: () => void;
  initialMode?: 'signin' | 'signup';
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onBackToLanding,
  initialMode = 'signin',
}) => {
  const {
    login, register, quickStart, loginDemo, loginWithGoogle,
    firebaseUser, emailVerificationPending, resendVerificationEmail, refreshEmailVerification, cancelEmailVerification, resetPassword,
  } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [displayName, setDisplayName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [googleLoading, setGoogleLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const getPasswordStrength = (pw: string): { score: number; label: string; color: string } => {
    if (!pw) return { score: 0, label: '', color: 'bg-slate-200 dark:bg-slate-800' };
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
    if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
    if (score === 3) return { score: 3, label: 'Good', color: 'bg-teal-500' };
    return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
  };
  const passwordStrength = getPasswordStrength(password);

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError(null);
    setNotice(null);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(err.message || 'Google Sign-In did not complete. Please ensure popups are allowed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'signup' && password.length < 8) {
      setError('Please choose a password with at least 8 characters.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }

    if (mode === 'signin' && !password) {
      setError('Please enter your account password.');
      return;
    }

    setLoading(true);
    setNotice(null);
    try {
      if (mode === 'signup') {
        await register(email.trim(), password, displayName.trim() || undefined, 'INR');
        setResendCooldown(60);
      } else {
        await login(email.trim(), password);
      }
    } catch (err: any) {
      setError(mapAuthError(err, 'Authentication failed. Please check your details and try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setError('Enter your email address first, then choose Forgot password.');
      return;
    }
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await resetPassword(email);
      setNotice('If an account uses this email, Firebase will send password reset instructions shortly.');
    } catch (err: any) {
      setError(err?.code === 'auth/too-many-requests'
        ? 'Too many requests. Wait a few minutes before trying again.'
        : err.message || 'Could not send password reset instructions.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerificationAction = async (action: 'resend' | 'check') => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (action === 'resend') {
        await resendVerificationEmail();
        setResendCooldown(60);
        setNotice('Verification email sent. Check your inbox and spam folder.');
      } else {
        await refreshEmailVerification();
      }
    } catch (err: any) {
      setError(mapAuthError(err, 'Could not verify your email yet.'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancelVerification = async () => {
    setLoading(true);
    try {
      await cancelEmailVerification();
      setNotice('Verification paused. You can finish it the next time you sign in.');
    } catch (err: any) {
      setError(err.message || 'Could not close verification.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestStart = async () => {
    setLoading(true);
    setError(null);
    try {
      await quickStart();
    } catch (err: any) {
      setError(err.message || 'Could not start a guest workspace right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async () => {
    setLoading(true);
    setError(null);
    try {
      await loginDemo();
    } catch (err: any) {
      setError(err.message || 'Could not launch the live demo workspace.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col text-slate-900 dark:text-white relative overflow-x-clip font-sans transition-colors selection:bg-emerald-500 selection:text-slate-950">
      {/* Subtle ambient glow matching landing page */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden z-0 opacity-50 dark:opacity-30"
        aria-hidden="true"
      >
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[560px] h-[300px] bg-gradient-to-tr from-emerald-500/20 via-teal-400/15 to-transparent rounded-full blur-3xl" />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div>
          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white px-2.5 py-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Back to Home</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="w-9 h-9 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </header>

      {/* Centered Auth Card */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 pb-10 pt-2">
        <div className="w-full max-w-[420px] animate-landing-enter">
          {/* Brand Lockup */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center gap-2.5 mb-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 font-display font-extrabold text-base flex items-center justify-center tracking-tight shadow-sm shadow-emerald-500/25">
                P
              </div>
              <span className="font-display text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                PRYORA
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Understand your money. Understand your habits.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xl shadow-slate-950/5 dark:border-slate-800 dark:shadow-black/40">
            {emailVerificationPending ? (
              <section aria-live="polite" className="space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="text-center">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Verify your email to continue</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    We sent a verification link to{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {firebaseUser?.email || email || 'your email address'}
                    </span>
                    . Open the link in your inbox (or spam folder), then click below.
                  </p>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-200 text-xs leading-relaxed">
                    {error}
                  </div>
                )}

                {notice && (
                  <div role="status" className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-200 text-xs leading-relaxed">
                    {notice}
                  </div>
                )}

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleVerificationAction('check')}
                    className="w-full h-11 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-500/20 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{loading ? 'Checking verification...' : "I've verified my email"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={loading || resendCooldown > 0}
                    onClick={() => handleVerificationAction('resend')}
                    className="w-full h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{resendCooldown > 0 ? `Resend email in ${resendCooldown}s` : 'Resend verification email'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleCancelVerification}
                    className="w-full py-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors disabled:opacity-50"
                  >
                    Use a different account
                  </button>
                </div>
              </section>
            ) : (
              <>
            {/* Mode Tabs */}
            <div
              role="tablist"
              aria-label="Sign-in mode"
              className="mb-5 w-full grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/70 dark:border-slate-700/60"
            >
              {[
                { value: 'signin' as const, label: 'Sign In' },
                { value: 'signup' as const, label: 'Create Account' },
              ].map(tab => {
                const selected = mode === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setMode(tab.value);
                      setError(null);
                      setNotice(null);
                    }}
                    className={`h-10 px-4 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                      selected
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-200 text-xs leading-relaxed">
                {error}
              </div>
            )}

            {notice && (
              <div role="status" className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-200 text-xs leading-relaxed">
                {notice}
              </div>
            )}

            {isFirebaseConfigured && (
              <>
                {/* Google Sign-In — harmonized across light and dark modes */}
                <button
                  id="btn_google_signin"
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading || loading}
                  className="w-full h-12 px-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-800 dark:text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>{googleLoading ? 'Verifying Google account...' : 'Continue with Google'}</span>
                </button>

                {/* Clean Flex Divider */}
                <div className="flex items-center gap-3 my-5">
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    or with email
                  </span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="input_auth_name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Your Name (optional)
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="input_auth_name"
                      type="text"
                      placeholder="e.g. Riya Patel"
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      className="w-full h-11 pl-10 pr-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all font-medium"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="input_auth_email"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="input_auth_email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all font-medium"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="input_auth_password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="input_auth_password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    minLength={mode === 'signup' ? 8 : undefined}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-11 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all"
                  />
                  <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {mode === 'signup' && password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map(level => (
                        <div
                          key={level}
                          className={`h-1 rounded-full transition-colors ${
                            passwordStrength.score >= level
                              ? passwordStrength.color
                              : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>Use 8+ chars with letters, numbers & symbols</span>
                      <span className="font-semibold">{passwordStrength.label}</span>
                    </p>
                  </div>
                )}
                {mode === 'signin' && isFirebaseConfigured && (
                  <button type="button" onClick={handlePasswordReset} disabled={loading} className="mt-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-50">Forgot password?</button>
                )}
              </div>

              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="input_auth_confirm_password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="input_auth_confirm_password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      className="w-full h-11 pl-10 pr-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all"
                    />
                  </div>
                </div>
              )}

              <button
                id="btn_auth_continue"
                type="submit"
                disabled={loading || googleLoading}
                className="w-full h-12 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[15px] font-bold inline-flex items-center justify-center gap-2 transition-all shadow-sm shadow-emerald-500/20 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>
                  {loading
                    ? mode === 'signup'
                      ? 'Creating Workspace...'
                      : 'Signing In...'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Sign In'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Compact Side-by-Side Secondary Options */}
            <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                id="btn_quick_demo"
                type="button"
                onClick={handleQuickDemo}
                disabled={loading || googleLoading}
                className="h-10 px-3 rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/80 dark:bg-emerald-500/10 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Live Demo</span>
              </button>

              <button
                id="btn_instant_start"
                type="button"
                onClick={handleGuestStart}
                disabled={loading || googleLoading}
                className="h-10 px-3 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors border border-slate-200/80 dark:border-slate-700/70 whitespace-nowrap disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                <span>Guest Workspace</span>
              </button>
            </div>
              </>
            )}
          </div>

          {/* Honest Security Footer */}
          <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-500 shrink-0" />
            <span>No bank passwords or account linking required</span>
          </div>
        </div>
      </main>
    </div>
  );
};
