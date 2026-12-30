import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase';
import { ADMIN_EMAILS } from '../lib/constants';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  authReady: boolean;
  isAdmin: boolean;
  supabaseReady: boolean;
  passwordRecoveryMode: boolean;
  clearPasswordRecovery: () => void;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<{
    user: User | null;
    needsEmailVerification: boolean;
    cooldownSeconds?: number;
  }>;
  verifySignupOtp: (
    email: string,
    code: string,
    fullName: string,
    password: string
  ) => Promise<User>;
  resendSignupOtp: (email: string, fullName?: string, password?: string) => Promise<{
    cooldownSeconds?: number;
  }>;
  requestPasswordResetOtp: (email: string) => Promise<{
    cooldownSeconds?: number;
  }>;
  verifyPasswordResetOtp: (
    email: string,
    code: string,
    newPassword: string
  ) => Promise<User>;
  resetPasswordForEmail: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchProfileRole(userId: string): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return String(data.role ?? '');
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profileRole, setProfileRole] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const nextSession = data.session ?? null;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        const role = await fetchProfileRole(nextSession.user.id);
        if (active) setProfileRole(role);
      } else {
        setProfileRole(null);
      }
      if (active) setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }
      setSession(nextSession ?? null);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        const role = await fetchProfileRole(nextSession.user.id);
        if (active) setProfileRole(role);
      } else {
        setProfileRole(null);
      }
      if (active) setAuthReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const isAdmin = useMemo(() => {
    if (!user) return false;
    if (profileRole === 'admin') return true;
    const email = user.email?.toLowerCase() ?? '';
    return ADMIN_EMAILS.includes(email);
  }, [user, profileRole]);

  const signInWithEmail = async (email: string, password: string) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      const msg = error?.message || 'Invalid email or password.';
      if (msg.toLowerCase().includes('invalid login credentials')) {
        throw new Error(
          'Invalid email or password. If you do not remember your password, tap "Forgot Password?" to verify via email code and set a new one.'
        );
      }
      throw new Error(msg);
    }
    return data.user;
  };

  const callSignupOtpApi = async (payload: Record<string, unknown>) => {
    const resp = await fetch('/api/signup-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(
        'Email verification service is unavailable here. Please use the deployed site (panchibeautystudio.vercel.app) where the mail server is active.'
      );
    }
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok) {
      const err = new Error(
        typeof data.error === 'string' && data.error
          ? data.error
          : 'Unable to send or verify email code. Please try again.'
      ) as Error & { code?: string };
      if (typeof data.code === 'string') {
        err.code = data.code;
      }
      throw err;
    }
    return data;
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    const cleanEmail = email.trim();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      throw new Error('Please enter your full name.');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const data = await callSignupOtpApi({
      action: 'send',
      name: cleanName,
      email: cleanEmail,
      password,
    });
    return {
      user: null,
      needsEmailVerification: true,
      cooldownSeconds:
        typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 45,
    };
  };

  const verifySignupOtp = async (
    email: string,
    code: string,
    fullName: string,
    password: string
  ) => {
    const client = requireSupabase();
    const cleanEmail = email.trim();
    const cleanCode = code.replace(/\s+/g, '');
    if (!cleanEmail) {
      throw new Error('Email address is missing. Please sign up again.');
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error('Please enter the 6-digit verification code sent to your email.');
    }
    if (password.length < 6) {
      throw new Error('Please enter your password (at least 6 characters).');
    }
    await callSignupOtpApi({
      action: 'verify',
      email: cleanEmail,
      code: cleanCode,
      name: fullName.trim(),
      password,
    });
    const { data, error } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data.user) {
      throw new Error(
        error?.message ||
          'Account verified! Please sign in with your email and password.'
      );
    }
    return data.user;
  };

  const resendSignupOtp = async (email: string, fullName = '', password = '') => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      throw new Error('Please enter your email address first.');
    }
    const data = await callSignupOtpApi({
      action: 'send',
      email: cleanEmail,
      name: fullName.trim(),
      password,
    });
    return {
      cooldownSeconds:
        typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 45,
    };
  };

  const requestPasswordResetOtp = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Please enter your email address first.');
    }
    const data = await callSignupOtpApi({
      action: 'reset_send',
      email: cleanEmail,
    });
    return {
      cooldownSeconds:
        typeof data.cooldownSeconds === 'number' ? data.cooldownSeconds : 45,
    };
  };

  const verifyPasswordResetOtp = async (
    email: string,
    code: string,
    newPassword: string
  ) => {
    const client = requireSupabase();
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.replace(/\s+/g, '');
    if (!cleanEmail) {
      throw new Error('Email address is missing. Please try again.');
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error('Please enter the 6-digit reset code sent to your email.');
    }
    if (newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    await callSignupOtpApi({
      action: 'reset_verify',
      email: cleanEmail,
      code: cleanCode,
      password: newPassword,
    });
    const { data, error } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password: newPassword,
    });
    if (error || !data.user) {
      throw new Error(
        error?.message ||
          'Password updated! Please sign in with your email and new password.'
      );
    }
    return data.user;
  };

  const resetPasswordForEmail = async (email: string) => {
    const client = requireSupabase();
    const trimmed = email.trim();
    if (!trimmed) {
      throw new Error('Please enter your email address.');
    }
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;
    const { error } = await client.auth.resetPasswordForEmail(trimmed, {
      redirectTo,
    });
    if (error) {
      throw new Error(error.message || 'Unable to send password reset email.');
    }
  };

  const updatePassword = async (newPassword: string) => {
    const client = requireSupabase();
    if (newPassword.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const { error } = await client.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      throw new Error(error.message || 'Unable to update password.');
    }
    setPasswordRecoveryMode(false);
  };

  const clearPasswordRecovery = () => setPasswordRecoveryMode(false);

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message || 'Unable to sign out.');
    }
    setProfileRole(null);
    setPasswordRecoveryMode(false);
  };

  const value: AuthContextValue = {
    user,
    session,
    authReady,
    isAdmin,
    supabaseReady: isSupabaseConfigured,
    passwordRecoveryMode,
    clearPasswordRecovery,
    signInWithEmail,
    signUpWithEmail,
    verifySignupOtp,
    resendSignupOtp,
    requestPasswordResetOtp,
    verifyPasswordResetOtp,
    resetPasswordForEmail,
    updatePassword,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
