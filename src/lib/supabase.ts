import { createClient, SupabaseClient } from '@supabase/supabase-js';

const getEnvConfig = () => {
  let url =
    (typeof window !== 'undefined' ? localStorage.getItem('supabase_url') : '') ||
    import.meta.env.VITE_SUPABASE_URL ||
    'https://bxqfftpjnbbqghvkku.supabase.co';

  url = url.trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    url = 'https://bxqfftpjnbbqghvkku.supabase.co';
  }

  const key =
    (typeof window !== 'undefined' ? localStorage.getItem('supabase_anon_key') : '') ||
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    '';
  return { url, key: key.trim() };
};

const { url: supabaseUrl, key: supabaseAnonKey } = getEnvConfig();

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && supabaseAnonKey !== 'public-anon-key'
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
  if (!supabaseAnonKey || supabaseAnonKey === 'public-anon-key') {
    throw new Error(
      'Supabase Anon Key is missing. Please paste your Supabase Anon Key below.'
    );
  }
  return supabase;
}
