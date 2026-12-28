import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { STUDIO } from '../lib/constants';
import { StudioImage } from '../components/StudioImage';

type AuthTab = 'login' | 'signup';

export function LoginPage() {
  const { user, authReady, supabaseReady, signInWithEmail, signUpWithEmail } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawRedirect = searchParams.get('redirect') || '/booking';
  const safeRedirect = rawRedirect.startsWith('/') ? rawRedirect : '/booking';

  const [tab, setTab] = useState<AuthTab>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      } else {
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
      }
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Authentication failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FDFBF8] min-h-[82vh] flex items-center justify-center px-5 sm:px-8 py-14">
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 rounded-xl overflow-hidden border border-[#E8DCD9] bg-white shadow-sm">
        {/* Visual column */}
        <div className="hidden md:block md:col-span-5 relative bg-[#FBF4F3]">
          <StudioImage
            src={STUDIO.images.bridalEmerald}
            alt="Panchi Beauty Studio bridal portrait"
            className="w-full h-full object-cover object-top"
            fallbackLabel={STUDIO.name}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#261F1E]/85 via-[#261F1E]/25 to-transparent flex flex-col justify-end p-7 text-white">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#E6CE9E] mb-1">
              {STUDIO.tagline}
            </p>
            <h2 className="font-serif text-2xl font-semibold leading-snug">
              Sign in with Supabase to manage bookings.
            </h2>
            <p className="text-xs text-white/80 mt-2 leading-relaxed">
              Use the email &amp; password created in your studio account to view all your
              appointment details.
            </p>
          </div>
        </div>

        {/* Form column */}
        <div className="md:col-span-7 p-7 sm:p-10">
          <div className="mb-6">
            <h1 className="font-serif text-3xl font-semibold text-[#261F1E] mb-1.5">
              {tab === 'login' ? 'Sign In' : 'Create Account'}
            </h1>
            <p className="text-sm text-[#655553]">
              Sign in with your Supabase email and password to book appointments and check
              your bookings.
            </p>
          </div>

          {!supabaseReady && (
            <div className="mb-5 rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#7F3845] leading-relaxed">
              Supabase is not connected yet. Set <code className="font-mono">VITE_SUPABASE_URL</code>{' '}
              and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in your environment
              and run <code className="font-mono">/supabase/migration.sql</code> in Supabase SQL
              Editor.
            </div>
          )}

          {/* Toggle tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 p-1 bg-[#FBF4F3] rounded-lg border border-[#EFE6E3] mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login');
                setErrorMsg('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'login'
                  ? 'bg-white text-[#261F1E] shadow-xs'
                  : 'text-[#655553] hover:text-[#261F1E]'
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
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                tab === 'signup'
                  ? 'bg-white text-[#261F1E] shadow-xs'
                  : 'text-[#655553] hover:text-[#261F1E]'
              }`}
            >
              Create Account
            </button>
          </div>

          {infoMsg && (
            <div
              role="status"
              className="mb-4 rounded-md border border-[#CBE0D2] bg-[#F2F8F4] px-4 py-3 text-xs text-[#356347] leading-relaxed"
            >
              {infoMsg}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#7F3845] leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-[#261F1E] mb-1.5"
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
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[#261F1E] mb-1.5"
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
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-[#261F1E] mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E8DCD9] bg-[#FDFBF8] text-[#261F1E] focus:outline-none focus:border-[#9E4B5A]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !supabaseReady}
              className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#9E4B5A] rounded-md hover:bg-[#7F3845] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? 'Please wait...'
                : tab === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
