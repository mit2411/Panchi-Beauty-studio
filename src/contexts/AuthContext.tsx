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
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<{
    user: User | null;
    needsEmailVerification: boolean;
  }>;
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
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return;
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
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: name.trim(),
        },
      },
    });
    if (error) {
      throw new Error(error.message || 'Unable to create account.');
    }
    if (data.user && data.session) {
      await client.from('profiles').upsert(
        {
          id: data.user.id,
          email: data.user.email ?? email.trim(),
          full_name: name.trim(),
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

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message || 'Unable to sign out.');
    }
    setProfileRole(null);
  };

  const value: AuthContextValue = {
    user,
    session,
    authReady,
    isAdmin,
    supabaseReady: isSupabaseConfigured,
    signInWithEmail,
    signUpWithEmail,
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
