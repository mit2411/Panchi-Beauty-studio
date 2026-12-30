import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { STUDIO } from '../lib/constants';
import { DEFAULT_SUPABASE_URL, isSupabaseConfigured } from '../lib/supabase';

type AuthTab = 'login' | 'signup' | 'verify' | 'forgot';

export function LoginPage() {
  const {
    user,
    authReady,
    signInWithEmail,
    signUpWithEmail,
    verifySignupOtp,
    resendSignupOtp,
    requestPasswordResetOtp,
    verifyPasswordResetOtp,
  } = useAuth();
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
  const [otpCode, setOtpCode] = useState('');
  const [otpPurpose, setOtpPurpose] = useState<'signup' | 'reset'>('signup');
  const [pendingEmail, setPendingEmail] = useState('');
  const [pendingName, setPendingName] = useState('');
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [needVerifyPassword, setNeedVerifyPassword] = useState(false);
  const [accountExistsEmail, setAccountExistsEmail] = useState('');
  const [anonKeyInput, setAnonKeyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (authReady && user) {
      navigate(safeRedirect, { replace: true });
    }
  }, [authReady, user, navigate, safeRedirect]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setAccountExistsEmail('');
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
          const cleanEmail = email.trim();
          setPendingEmail(cleanEmail);
          setPendingName(fullName.trim());
          setOtpCode('');
          setOtpPurpose('signup');
          setNeedVerifyPassword(false);
          setResendCooldown(result.cooldownSeconds ?? 45);
          setTab('verify');
          setInfoMsg(
            `We sent a 6-digit verification code to ${cleanEmail}. Enter it below (check spam folder too) to activate your account.`
          );
          showToast('Verification code sent to your email!', 'info');
        } else {
          showToast('Account created! You can now book appointments.', 'success');
          navigate(safeRedirect, { replace: true });
        }
      } else if (tab === 'verify') {
        if (otpPurpose === 'reset') {
          await verifyPasswordResetOtp(pendingEmail || email, otpCode, password);
          showToast('Email verified & password updated! Welcome back.', 'success');
        } else {
          await verifySignupOtp(pendingEmail || email, otpCode, pendingName || fullName, password);
          showToast('Email verified! Welcome to Panchi Beauty Studio.', 'success');
        }
        navigate(safeRedirect, { replace: true });
      } else {
        const cleanEmail = email.trim();
        const res = await requestPasswordResetOtp(cleanEmail);
        setPendingEmail(cleanEmail);
        setOtpCode('');
        setPassword('');
        setOtpPurpose('reset');
        setNeedVerifyPassword(true);
        setResendCooldown(res.cooldownSeconds ?? 45);
        setTab('verify');
        setInfoMsg(
          `A 6-digit password reset code has been sent to ${cleanEmail}. Enter the code and choose a new password below.`
        );
        showToast('Password reset code sent to your email!', 'success');
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Authentication failed. Please try again.';
      const errCode = (error as { code?: string })?.code;
      const lower = msg.toLowerCase();
      if (lower === 'failed to fetch' || lower.includes('networkerror') || lower.includes('load failed')) {
        if (tab === 'login') {
          setErrorMsg(
            `Unable to connect to the login server (${DEFAULT_SUPABASE_URL}). Please refresh the page, check your internet connection, or try turning off any VPN / ad-blocker.`
          );
        } else {
          setErrorMsg(
            'Unable to reach the verification mail server right now (possible network timeout). Please check your inbox/spam first — if no code arrived, wait a few seconds and try again.'
          );
        }
      } else if (errCode === 'ACCOUNT_EXISTS' || lower.includes('already exists')) {
        setAccountExistsEmail(email.trim());
        setErrorMsg(msg);
      } else if (tab === 'login' && lower.includes('email not confirmed')) {
        const cleanEmail = email.trim();
        setPendingEmail(cleanEmail);
        setOtpCode('');
        setOtpPurpose('signup');
        setNeedVerifyPassword(password.length < 6);
        setTab('verify');
        setInfoMsg(
          `Your email (${cleanEmail}) is not verified yet. Tap "Resend Verification Code" below to receive a 6-digit code in your inbox.`
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartResetFromExisting = async () => {
    const targetEmail = (accountExistsEmail || email).trim();
    if (!targetEmail || submitting) return;
    setErrorMsg('');
    setInfoMsg('');
    setAccountExistsEmail('');
    setSubmitting(true);
    try {
      const res = await requestPasswordResetOtp(targetEmail);
      setPendingEmail(targetEmail);
      setOtpCode('');
      setPassword('');
      setOtpPurpose('reset');
      setNeedVerifyPassword(true);
      setResendCooldown(res.cooldownSeconds ?? 45);
      setTab('verify');
      setInfoMsg(
        `We sent a 6-digit verification code to ${targetEmail}. Enter it below and set your new password to log in.`
      );
      showToast('Verification code sent to your email!', 'success');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to send reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    const targetEmail = (pendingEmail || email).trim();
    if (!targetEmail || resendCooldown > 0 || resending) return;
    setErrorMsg('');
    setResending(true);
    try {
      const res =
        otpPurpose === 'reset'
          ? await requestPasswordResetOtp(targetEmail)
          : await resendSignupOtp(targetEmail, pendingName || fullName, password);
      setResendCooldown(res.cooldownSeconds ?? 45);
      setInfoMsg(`A new 6-digit verification code has been sent to ${targetEmail}. Please check your inbox and spam folder.`);
      showToast('New verification code sent!', 'success');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to resend verification code.');
    } finally {
      setResending(false);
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
                : tab === 'verify'
                ? otpPurpose === 'reset'
                  ? 'Reset Password'
                  : 'Verify Email'
                : 'Reset Password'}
            </h1>
            <p className="text-xs text-[#5F4F4D] leading-relaxed">
              {tab === 'forgot'
                ? 'Enter your registered email address to receive a 6-digit verification code.'
                : tab === 'verify'
                ? otpPurpose === 'reset'
                  ? `Enter the 6-digit code sent to ${pendingEmail || email || 'your email'} and set a new password.`
                  : `Enter the verification code sent to ${pendingEmail || email || 'your email'}.`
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
          {tab === 'login' || tab === 'signup' ? (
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
                  setAccountExistsEmail('');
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
                  setAccountExistsEmail('');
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
                  setTab(tab === 'verify' && otpPurpose === 'signup' ? 'signup' : 'login');
                  setErrorMsg('');
                  setInfoMsg('');
                  setAccountExistsEmail('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C3949] hover:text-[#6E2937] underline underline-offset-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>
                  {tab === 'verify' && otpPurpose === 'signup'
                    ? 'Change Email / Back to Sign Up'
                    : 'Back to Sign In'}
                </span>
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
              className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937] leading-relaxed space-y-2.5"
            >
              <p>{errorMsg}</p>
              {accountExistsEmail && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleStartResetFromExisting}
                  className="w-full py-2 px-3 rounded-md bg-[#8C3949] text-white text-xs font-medium hover:bg-[#6E2937] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Sending code...' : 'Reset Password via Code'}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'verify' ? (
              <>
                <div>
                  <label
                    htmlFor="auth-otp"
                    className="block text-xs font-medium text-[#241C1B] mb-1.5"
                  >
                    6-Digit Verification Code
                  </label>
                  <input
                    id="auth-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    minLength={6}
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit code"
                    className="w-full px-3.5 py-3 text-center text-lg font-semibold tracking-[0.35em] rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#8C7A77] text-center">
                    Check your inbox and spam/junk folder for the code from {STUDIO.name}.
                  </p>
                </div>

                {needVerifyPassword && (
                  <div>
                    <label
                      htmlFor="auth-verify-password"
                      className="block text-xs font-medium text-[#241C1B] mb-1.5"
                    >
                      {otpPurpose === 'reset' ? 'New Password' : 'Password (to activate & sign in)'}
                    </label>
                    <input
                      id="auth-verify-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || otpCode.length !== 6 || password.length < 6}
                  className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
                >
                  {submitting
                    ? 'Verifying...'
                    : otpPurpose === 'reset'
                    ? 'Verify Code & Set New Password'
                    : 'Verify & Activate Account'}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    disabled={resending || resendCooldown > 0}
                    onClick={handleResendOtp}
                    className="text-xs font-medium text-[#8C3949] hover:text-[#6E2937] underline underline-offset-2 disabled:text-[#8C7A77] disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                  >
                    {resending
                      ? 'Sending new code...'
                      : resendCooldown > 0
                      ? `Resend Code in ${resendCooldown}s`
                      : 'Resend Verification Code'}
                  </button>
                </div>
              </>
            ) : (
              <>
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
                    : 'Send 6-Digit Reset Code'}
                </button>
              </>
            )}
          </form>
        </motion.div>
      </div>

      <div className="py-4 text-center text-xs text-[#8C7A77]">
        © {new Date().getFullYear()} {STUDIO.name}. All rights reserved.
      </div>
    </div>
  );
}
