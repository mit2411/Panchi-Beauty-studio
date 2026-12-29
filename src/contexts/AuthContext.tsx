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
  }>;
  verifySignupOtp: (email: string, code: string, fullName?: string) => Promise<User>;
  resendSignupOtp: (email: string) => Promise<void>;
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
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid email or password.');
    }
    return data.user;
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    const client = requireSupabase();
    const cleanEmail = email.trim();
    const cleanName = name.trim();
    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: cleanName,
        },
      },
    });
    if (error) {
      throw new Error(error.message || 'Unable to create account.');
    }
    // Supabase returns an empty identities array when the email is already registered
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('An account with this email already exists. Please sign in or reset your password.');
    }
    if (data.user && data.session) {
      await client.from('profiles').upsert(
        {
          id: data.user.id,
          email: data.user.email ?? cleanEmail,
          full_name: cleanName,
          role: 'customer',
        },
        { onConflict: 'id' }
      );
    }
    return {
      user: data.user ?? null,
      needsEmailVerification: Boolean(data.user && !data.session),
    };
  };

  const verifySignupOtp = async (email: string, code: string, fullName?: string) => {
    const client = requireSupabase();
    const cleanEmail = email.trim();
    const cleanCode = code.replace(/\s+/g, '');
    if (!cleanEmail) {
      throw new Error('Email address is missing. Please sign up again.');
    }
    if (!/^\d{6,8}$/.test(cleanCode)) {
      throw new Error('Please enter the 6 or 8-digit verification code sent to your email.');
    }
    const { data, error } = await client.auth.verifyOtp({
      email: cleanEmail,
      token: cleanCode,
      type: 'signup',
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid or expired verification code. Please try again.');
    }
    const resolvedName =
      fullName?.trim() ||
      (typeof data.user.user_metadata?.full_name === 'string'
        ? data.user.user_metadata.full_name.trim()
        : '');
    await client.from('profiles').upsert(
      {
        id: data.user.id,
        email: data.user.email ?? cleanEmail,
        full_name: resolvedName,
        role: 'customer',
      },
      { onConflict: 'id' }
    );
    return data.user;
  };

  const resendSignupOtp = async (email: string) => {
    const client = requireSupabase();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      throw new Error('Please enter your email address first.');
    }
    const { error } = await client.auth.resend({
      type: 'signup',
      email: cleanEmail,
    });
    if (error) {
      throw new Error(error.message || 'Unable to resend verification code. Please wait a moment and try again.');
    }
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
