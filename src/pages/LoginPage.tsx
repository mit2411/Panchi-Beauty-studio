import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { STUDIO } from '../lib/constants';
import { StudioImage } from '../components/StudioImage';

type AuthTab = 'login' | 'signup';

function getFriendlyAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  if (code === 'auth/operation-not-allowed') {
    return 'Email & password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Please enable it there or continue with Google Sign-In below.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (code === 'auth/user-not-found') {
    return 'No account found with this email. Switch to Create Account to sign up.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing. Please try again.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
}

export function LoginPage() {
  const { user, authReady, signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth();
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

  useEffect(() => {
    if (authReady && user) {
      navigate(safeRedirect, { replace: true });
    }
  }, [authReady, user, navigate, safeRedirect]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(email, password);
        showToast('Welcome back to Panchi Bridal Studio!', 'success');
      } else {
        if (fullName.trim().length < 2) {
          setErrorMsg('Please enter your full name.');
          setSubmitting(false);
          return;
        }
        await signUpWithEmail(fullName, email, password);
        showToast('Account created! You can now book appointments.', 'success');
      }
      navigate(safeRedirect, { replace: true });
    } catch (error) {
      setErrorMsg(getFriendlyAuthError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
      showToast('Signed in with Google successfully.', 'success');
      navigate(safeRedirect, { replace: true });
    } catch (error) {
      setErrorMsg(getFriendlyAuthError(error));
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
            src={STUDIO.images.interior}
            alt="Panchi Bridal Studio interior"
            className="w-full h-full object-cover"
            fallbackLabel="Panchi Bridal Studio"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#261F1E]/80 via-[#261F1E]/25 to-transparent flex flex-col justify-end p-7 text-white">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#E6CE9E] mb-1">
              {STUDIO.tagline}
            </p>
            <h2 className="font-serif text-2xl font-semibold leading-snug">
              Book your next studio visit online.
            </h2>
            <p className="text-xs text-white/80 mt-2 leading-relaxed">
              Manage appointments, pick preferred time slots, and track confirmations effortlessly.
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
              Sign in to book appointments and view your booking history.
            </p>
          </div>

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

          {/* Google Sign-In */}
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 flex items-center justify-center gap-2.5 text-sm font-medium text-[#261F1E] bg-white border border-[#D9CBC7] rounded-md hover:bg-[#FBF4F3] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="flex-1 h-px bg-[#EFE6E3]" />
            <span className="text-[11px] text-[#8C7A77]">or use email &amp; password</span>
            <div className="flex-1 h-px bg-[#EFE6E3]" />
          </div>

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
              disabled={submitting}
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
