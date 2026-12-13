import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  ArrowLeft,
  CheckCircle2,
  Delete,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { useBilling } from '../context/BillingContext';

export const LoginPage: React.FC = () => {
  const { db, verifyShopPin, notify } = useBilling();

  const [mode, setMode] = useState<'pin' | 'cloud' | 'forgot'>('pin');

  // PIN state
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState<number>(() =>
    Number(sessionStorage.getItem('samiksha_pin_attempts') || 0)
  );
  const [lockedUntil, setLockedUntil] = useState<number>(() =>
    Number(sessionStorage.getItem('samiksha_pin_lock_until') || 0)
  );
  const [lockSecondsLeft, setLockSecondsLeft] = useState<number>(0);
  const pinInputRef = useRef<HTMLInputElement>(null);

  // Cloud login state
  const [email, setEmail] = useState(() => localStorage.getItem('samiksha_saved_email') || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(
    () => Boolean(localStorage.getItem('samiksha_saved_email'))
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Focus PIN input on mount or mode switch
  useEffect(() => {
    if (mode === 'pin') {
      pinInputRef.current?.focus();
    }
  }, [mode]);

  // Countdown timer when PIN keypad is temporarily locked
  useEffect(() => {
    const updateCountdown = () => {
      const remaining = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000));
      setLockSecondsLeft(remaining);
      if (remaining === 0 && lockedUntil > 0) {
        setLockedUntil(0);
        setFailedAttempts(0);
        sessionStorage.removeItem('samiksha_pin_lock_until');
        sessionStorage.removeItem('samiksha_pin_attempts');
        setPinError(null);
      }
    };
    updateCountdown();
    if (lockedUntil <= Date.now()) return;
    const timer = setInterval(updateCountdown, 500);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const isPinLocked = lockSecondsLeft > 0;

  // Handle PIN entry
  const handlePinDigit = (digit: string) => {
    if (isPinLocked) return;
    if (pin.length < 4) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setPinError(null);

      // Auto-submit on 4th digit
      if (nextPin.length === 4) {
        void validatePin(nextPin);
      }
    }
  };

  const handlePinBackspace = () => {
    if (isPinLocked) return;
    setPin((prev) => prev.slice(0, -1));
    setPinError(null);
  };

  const validatePin = async (pinToTest: string) => {
    if (isPinLocked) return;
    const success = await verifyShopPin(pinToTest);
    if (success) {
      setFailedAttempts(0);
      setLockedUntil(0);
      sessionStorage.removeItem('samiksha_pin_attempts');
      sessionStorage.removeItem('samiksha_pin_lock_until');
      notify('Shop access granted!', 'success');
    } else {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      sessionStorage.setItem('samiksha_pin_attempts', String(nextAttempts));

      if (nextAttempts >= 5) {
        const until = Date.now() + 30_000;
        setLockedUntil(until);
        sessionStorage.setItem('samiksha_pin_lock_until', String(until));
        setPinError('Too many failed attempts. Keypad locked for 30s — or use Owner Sign In.');
      } else {
        setPinError(
          `Incorrect Shop PIN (${5 - nextAttempts} attempts left before 30s cooldown).`
        );
      }
      setPin('');
      pinInputRef.current?.focus();
    }
  };

  const handlePinKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isPinLocked) return;
    if (e.key === 'Backspace') {
      handlePinBackspace();
    } else if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      handlePinDigit(e.key);
    } else if (e.key === 'Enter' && pin.length === 4) {
      void validatePin(pin);
    }
  };

  // Handle Cloud Sign In
  const handleCloudSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setMessage(null);
    setBusy(true);

    try {
      if (rememberEmail) {
        localStorage.setItem('samiksha_saved_email', email.trim());
      } else {
        localStorage.removeItem('samiksha_saved_email');
      }

      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) throw err;
      notify('Owner signed in successfully!', 'success');
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setBusy(false);
    }
  };

  // Handle Password Reset
  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setMessage(null);
    setBusy(true);

    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      });
      if (err) throw err;
      setMessage('Password reset link sent! Check your inbox to set a new password.');
    } catch (err: any) {
      setError(err?.message || 'Failed to send password reset email.');
    } finally {
      setBusy(false);
    }
  };

  const shopName = db?.shopProps?.shopName || 'Samiksha Ladies Fashion';
  const logoUrl = db?.shopProps?.logoUrl;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#161D2E] to-[#1E293B] px-4 py-8">
      {/* Decorative background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden">
        {/* Brand Header */}
        <div className="px-6 pt-7 pb-5 text-center bg-gradient-to-b from-slate-50 to-white border-b border-slate-100">
          <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-[#161D2E] text-white flex items-center justify-center shadow-md border-2 border-slate-200 p-1 overflow-hidden">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className="w-full h-full object-contain" />
            ) : (
              <span className="font-brand font-black text-2xl text-amber-400">S</span>
            )}
          </div>
          <h1 className="font-bold text-lg text-slate-900 tracking-tight">{shopName}</h1>
          <p className="text-[11px] font-semibold text-blue-700 tracking-wider uppercase mt-0.5">
            Retail POS & Billing Suite
          </p>
        </div>

        {/* Tab Switcher */}
        {mode !== 'forgot' && (
          <div className="px-6 pt-4">
            <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold text-slate-600">
              <button
                type="button"
                onClick={() => {
                  setMode('pin');
                  setError(null);
                  setMessage(null);
                }}
                className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === 'pin'
                    ? 'bg-white text-slate-900 shadow-2xs font-extrabold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                Shop PIN
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('cloud');
                  setError(null);
                  setMessage(null);
                }}
                className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === 'cloud'
                    ? 'bg-white text-slate-900 shadow-2xs font-extrabold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Lock className="w-3.5 h-3.5 text-slate-700" />
                Owner Sign In
              </button>
            </div>
          </div>
        )}

        {/* Error / Success Messages */}
        <div className="px-6 pt-4">
          {error && (
            <div className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 font-medium animate-in fade-in">
              {error}
            </div>
          )}
          {message && (
            <div className="mb-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 font-medium flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{message}</span>
            </div>
          )}
        </div>

        {/* Tab 1: Quick Shop PIN */}
        {mode === 'pin' && (
          <div className="px-6 pb-6 pt-2 text-center space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Enter Shop PIN</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Fast daily access for counter billing & inventory
              </p>
            </div>

            {/* Hidden Input for Keyboard Typing */}
            <input
              ref={pinInputRef}
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={() => {}}
              onKeyDown={handlePinKeyDown}
              className="sr-only"
              aria-label="Enter 4-digit PIN"
            />

            {/* PIN Dots Display */}
            <div
              onClick={() => pinInputRef.current?.focus()}
              className="flex justify-center items-center gap-4 py-2 cursor-pointer"
            >
              {[0, 1, 2, 3].map((index) => {
                const filled = pin.length > index;
                return (
                  <div
                    key={index}
                    className={`w-4 h-4 rounded-full transition-all duration-150 ${
                      filled
                        ? 'bg-blue-600 scale-110 shadow-xs'
                        : 'border-2 border-slate-300 bg-slate-100'
                    }`}
                  />
                );
              })}
            </div>

            {isPinLocked ? (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-semibold">
                Keypad temporarily locked ({lockSecondsLeft}s). Use Owner Sign In or wait.
              </div>
            ) : (
              pinError && (
                <p className="text-xs text-rose-600 font-semibold animate-shake">{pinError}</p>
              )
            )}

            {/* On-screen Numeric Keypad for POS Touchscreens */}
            <div className="grid grid-cols-3 gap-2.5 max-w-[240px] mx-auto pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={isPinLocked}
                  onClick={() => handlePinDigit(digit)}
                  className="h-12 rounded-2xl bg-slate-50 hover:bg-blue-50 active:bg-blue-100 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 text-lg font-bold text-slate-800 shadow-2xs transition active:scale-95 cursor-pointer flex items-center justify-center"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                disabled={isPinLocked}
                onClick={() => setPin('')}
                className="h-12 rounded-2xl bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 text-xs font-bold text-slate-500 transition cursor-pointer flex items-center justify-center"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={isPinLocked}
                onClick={() => handlePinDigit('0')}
                className="h-12 rounded-2xl bg-slate-50 hover:bg-blue-50 active:bg-blue-100 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 text-lg font-bold text-slate-800 shadow-2xs transition active:scale-95 cursor-pointer flex items-center justify-center"
              >
                0
              </button>
              <button
                type="button"
                disabled={isPinLocked}
                onClick={handlePinBackspace}
                className="h-12 rounded-2xl bg-slate-50 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-200 text-slate-700 transition cursor-pointer flex items-center justify-center"
                title="Backspace"
              >
                <Delete className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <div className="pt-2">
              <p className="text-[11px] text-slate-400">
                Enter your 4-digit store counter PIN (configurable in Settings).
              </p>
            </div>
          </div>
        )}

        {/* Tab 2: Owner Cloud Sign In */}
        {mode === 'cloud' && (
          <form onSubmit={handleCloudSubmit} className="px-6 pb-6 pt-2 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Owner Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@samiksha.in"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError(null);
                    setMessage(null);
                  }}
                  className="text-xs text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => setRememberEmail(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span>Remember my email</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#1A56DB] hover:bg-blue-700 text-white text-sm font-bold transition shadow-md disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              {busy ? (
                <span>Signing in...</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sign In to Shop</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* Tab 3: Forgot Password Recovery */}
        {mode === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="px-6 pb-6 pt-2 space-y-4">
            <div>
              <button
                type="button"
                onClick={() => {
                  setMode('cloud');
                  setError(null);
                  setMessage(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </button>
              <h2 className="text-sm font-bold text-slate-800">Reset Owner Password</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter your registered shop email to receive a password reset link.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@samiksha.in"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition shadow-md disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Sending link...' : 'Send Reset Link'}
            </button>
          </form>
        )}

        {/* Security Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-400 font-medium">
          <Shield className="w-3.5 h-3.5 text-emerald-600" />
          <span>256-Bit SSL Encrypted POS Connection · Protected Business Data</span>
        </div>
      </div>
    </div>
  );
};
