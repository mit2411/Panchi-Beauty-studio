import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { STUDIO } from '../lib/constants';

export function ResetPasswordPage() {
  const { user, authReady, updatePassword } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please enter the same password twice.');
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(newPassword);
      setDone(true);
      showToast('Password updated successfully! You can now sign in.', 'success');
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Unable to update password. Please try requesting a new reset link.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-gradient-to-b from-[#F9F1F2] via-[#FAF7F2] to-[#FAF7F2] min-h-[88vh] flex flex-col justify-between">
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

      <div className="flex-1 flex items-center justify-center px-5 sm:px-8 py-8">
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
            <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#A68246]">
              Account Security
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#241C1B]">
              Set New Password
            </h1>
            <p className="text-xs text-[#5F4F4D] leading-relaxed">
              Enter a new password for your {STUDIO.name} account.
            </p>
          </div>

          {!authReady ? (
            <div className="h-32 rounded-lg bg-[#FAF7F2] animate-pulse" />
          ) : done ? (
            <div className="text-center space-y-4 py-2">
              <div className="w-12 h-12 rounded-full bg-[#ECFDF3] text-[#15803D] mx-auto flex items-center justify-center border border-[#ABEFC6]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm text-[#241C1B] font-medium">
                Your password has been updated.
              </p>
              <button
                type="button"
                onClick={() => navigate('/booking', { replace: true })}
                className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors cursor-pointer"
              >
                Continue to Studio
              </button>
            </div>
          ) : !user ? (
            <div className="space-y-4 text-center">
              <div className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937] leading-relaxed">
                This password reset link is invalid or has expired. Please request a fresh reset
                link from the Sign In page.
              </div>
              <Link
                to="/login?mode=forgot"
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                <span>Request New Reset Link</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md border border-[#E6C5CB] bg-[#FDF4F5] px-4 py-3 text-xs text-[#6E2937]"
                >
                  {errorMsg}
                </div>
              )}

              <p className="text-xs text-[#5F4F4D] bg-[#FAF7F2] border border-[#E7DCD6] rounded-md px-3 py-2">
                Updating password for: <strong className="text-[#241C1B]">{user.email}</strong>
              </p>

              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-medium text-[#241C1B] mb-1.5"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5F4F4D] hover:text-[#241C1B] cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-medium text-[#241C1B] mb-1.5"
                >
                  Confirm New Password
                </label>
                <input
                  id="confirm-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#E7DCD6] bg-[#FAF7F2] text-[#241C1B] focus:outline-none focus:border-[#8C3949]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-5 text-sm font-medium text-white bg-[#8C3949] rounded-md hover:bg-[#6E2937] transition-colors disabled:opacity-60 cursor-pointer shadow-xs"
              >
                {submitting ? 'Updating Password...' : 'Save New Password'}
              </button>
            </form>
          )}
        </motion.div>
      </div>

      <div className="py-4 text-center text-xs text-[#8C7A77]">
        © {new Date().getFullYear()} {STUDIO.name}. All rights reserved.
      </div>
    </div>
  );
}
