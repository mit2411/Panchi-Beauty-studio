import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { STUDIO } from '../lib/constants';
import { DEFAULT_SUPABASE_URL, isSupabaseConfigured } from '../lib/supabase';

type AuthTab = 'login' | 'signup' | 'forgot';

export function LoginPage() {
  const { user, authReady, signInWithEmail, signUpWithEmail, resetPasswordForEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawRedirect = searchParams.get('redirect') || '/booking';
  const safeRedirect = rawRedirect.startsWith('/') ? rawRedirect : '/booking';
  const requestedMode = searchParams.get('mode');

  const [tab, setTab] = useState<AuthTab>(
    requestedMode === 'forgot' ? 'forgot' : requestedMode === 'signup' ? 'signup' : 'login'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [anonKeyInput, setAnonKeyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (authReady && user) {
      navigate(safeRedirect, { replace: true });
    }
  }, [authReady, user, navigate, safeRedirect]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(email, password);
        showToast(`Welcome back to ${STUDIO.name}!`, 'success');
        navigate(safeRedirect, { replace: true });
      } else if (tab === 'signup') {
        if (fullName.trim().length < 2) {
          setErrorMsg('Please enter your full name.');
          setSubmitting(false);
          return;
        }
        const result = await signUpWithEmail(fullName, email, password);
        if (result.needsEmailVerification) {
          setInfoMsg(
            'Account created! Please confirm your email address using the link sent to your inbox, then sign in here.'
          );
          setTab('login');
          showToast('Check your email to confirm your account.', 'info');
        } else {
          showToast('Account created! You can now book appointments.', 'success');
          navigate(safeRedirect, { replace: true });
        }
      } else {
        await resetPasswordForEmail(email);
        setInfoMsg(
          `Password reset link sent to ${email.trim()}. Check your inbox (and spam folder) and open the link to set a new password.`
        );
        showToast('Password reset email sent!', 'success');
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Authentication failed. Please try again.';
      if (msg.toLowerCase().includes('failed to fetch') || msg.toLowerCase().includes('fetch')) {
        setErrorMsg(
          `Unable to reach Supabase (${DEFAULT_SUPABASE_URL}). Please verify your Supabase project is active and your VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in Vercel match Project Settings > API.`
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] min-h-[88vh] flex flex-col justify-between">
      {/* Top bar with Home button */}
      <div className="w-full max-w-7xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#5F4F4D] hover:text-[#241C1B] bg-white border border-[#D9C49C] px-3.5 py-2 rounded-md shadow-2xs transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-serif text-lg font-semibold text-[#241C1B]"
        >
          <img
            src={STUDIO.logo}
            alt="Panchi Beauty Studio logo"
            className="w-8 h-8 rounded-full object-cover border border-[#C7A76C] bg-[#141414]"
          />
          <span>{STUDIO.name}</span>
        </Link>
      </div>

      <div className="flex-1 flex items-center justify-center px-5 sm:px-8 py-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-md w-full bg-white border border-[#E5D5C5] rounded-xl p-8 shadow-sm space-y-6"
        >
          <div className="text-center space-y-2">
            <img
              src={STUDIO.logo}
              alt="Panchi Beauty Studio crest"
              className="w-16 h-16 rounded-xl object-cover border border-[#C7A76C] bg-[#141414] mx-auto shadow-xs"
            />
            <h1 className="font-serif text-3xl font-semibold text-[#241C1B]">
              {tab === 'login'
                ? 'Sign In'
                : tab === 'signup'
                ? 'Create Account'
                : 'Reset Password'}
            </h1>
            <p className="text-xs text-[#5F4F4D] leading-relaxed">
              {tab === 'forgot'
                ? 'Enter your registered email address to receive a password reset link.'
                : 'Sign in with your email and password to book appointments and check your bookings.'}
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] p-4 text-xs text-[#6E2937] space-y-3">
              <p className="font-semibold text-sm">Connect Supabase Anon Key</p>
              <p className="leading-relaxed">
                Paste your Supabase public anon key below to connect in this browser:
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = anonKeyInput.trim();
                  if (!val || val === 'anon public key' || val === 'public-anon-key' || val.length < 20 || /\s/.test(val)) {
                    setErrorMsg('Please paste your actual Supabase Anon Key (e.g. starting with "eyJ..." or "sb_publishable_...").');
                    return;
                  }
                  localStorage.setItem('supabase_url', DEFAULT_SUPABASE_URL);
                  localStorage.setItem('supabase_anon_key', val);
                  window.location.reload();
                }}
                className="space-y-2.5"
              >
                <input
                  type="password"
                  placeholder="Paste anon / publishable key"
                  value={anonKeyInput}
                  onChange={(e) => setAnonKeyInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-[#E6C5CB] bg-white text-[#241C1B]"
                  required
                />
                <button
                  type="submit"
                  className="w-full py-2 bg-[#6E2937] text-white rounded font-medium text-xs hover:bg-[#58202c] transition-colors cursor-pointer"
                >
                  Save &amp; Connect Supabase
                </button>
              </form>
            </div>
          )}

          {/* Toggle tabs */}
          {tab !== 'forgot' ? (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 p-1 bg-[#F9F1F2] rounded-lg border border-[#EFE6E3]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                onClick={() => {
                  setTab('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  tab === 'login'
                    ? 'bg-white text-[#241C1B] shadow-xs'
                    : 'text-[#5F4F4D] hover:text-[#241C1B]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signup'}
                onClick={() => {
                  setTab('signup');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  tab === 'signup'
                    ? 'bg-white text-[#241C1B] shadow-xs'
                    : 'text-[#5F4F4D] hover:text-[#241C1B]'
                }`}
              >
                Create Account
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C3949] hover:text-[#6E2937] underline underline-offset-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="rounded-md border border-[#CBE0D2] bg-[#F2F8F4] px-4 py-3 text-xs text-[#356347] leading-relaxed"
            >
              {infoMsg}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937] leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-[#241C1B] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[#241C1B] mb-1.5"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
              />
            </div>

            {tab !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[#241C1B]"
                  >
                    Password
                  </label>
                  {tab === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setTab('forgot');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="text-[11px] font-medium text-[#8C3949] hover:text-[#6E2937] underline underline-offset-2 cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {submitting
                ? 'Please wait...'
                : tab === 'login'
                ? 'Sign In'
                : tab === 'signup'
                ? 'Create Account'
                : 'Send Password Reset Link'}
            </button>
          </form>
        </motion.div>
      </div>

      <div className="py-4 text-center text-xs text-[#8C7A77]">
        © {new Date().getFullYear()} {STUDIO.name}. All rights reserved.
      </div>
    </div>
  );
}
