import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_SUPABASE_URL = 'https://bxqfftpjnbbqggqhvkku.supabase.co';
const TYPO_SUPABASE_HOST = 'bxqfftpjnbbqghvkku.supabase.co';
const CORRECT_SUPABASE_HOST = 'bxqfftpjnbbqggqhvkku.supabase.co';

function normalizeSupabaseUrl(raw: string): string {
  let url = raw.trim().replace(/\/+$/, '');
  if (url.includes(TYPO_SUPABASE_HOST)) {
    url = url.replace(TYPO_SUPABASE_HOST, CORRECT_SUPABASE_HOST);
  }
  return url;
}

function isValidAnonKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed || trimmed.length < 20) return false;
  if (trimmed === 'public-anon-key' || trimmed === 'anon public key') return false;
  if (/\s/.test(trimmed)) return false;
  return true;
}

const getEnvConfig = () => {
  const envUrl = normalizeSupabaseUrl(String(import.meta.env.VITE_SUPABASE_URL || ''));
  const envKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  let lsUrl = '';
  let lsKey = '';
  if (typeof window !== 'undefined') {
    const rawLsUrl = localStorage.getItem('supabase_url') || '';
    if (rawLsUrl.includes(TYPO_SUPABASE_HOST)) {
      const fixed = normalizeSupabaseUrl(rawLsUrl);
      localStorage.setItem('supabase_url', fixed);
      lsUrl = fixed;
    } else {
      lsUrl = normalizeSupabaseUrl(rawLsUrl);
    }
    lsKey = (localStorage.getItem('supabase_anon_key') || '').trim();
  }

  let url = (envUrl && /^https?:\/\//i.test(envUrl) ? envUrl : '') ||
    (lsUrl && /^https?:\/\//i.test(lsUrl) ? lsUrl : '') ||
    DEFAULT_SUPABASE_URL;

  const key = (isValidAnonKey(envKey) ? envKey : '') || (isValidAnonKey(lsKey) ? lsKey : '');

  return { url, key };
};

const { url: supabaseUrl, key: supabaseAnonKey } = getEnvConfig();

export const activeSupabaseUrl = supabaseUrl;

export const isSupabaseConfigured = Boolean(
  supabaseUrl && /^https?:\/\//i.test(supabaseUrl) && isValidAnonKey(supabaseAnonKey)
);

export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseAnonKey || 'public-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

export function requireSupabase(): SupabaseClient {
  if (!isValidAnonKey(supabaseAnonKey)) {
    throw new Error(
      'Supabase Anon Key is missing or invalid. Please check your configuration.'
    );
  }
  return supabase;
}

export function createEphemeralClient(): SupabaseClient {
  if (!isValidAnonKey(supabaseAnonKey)) {
    throw new Error('Supabase Anon Key is missing or invalid.');
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
