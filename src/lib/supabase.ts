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
    'public-anon-key';
  return { url, key: key.trim() };
};

const { url: supabaseUrl, key: supabaseAnonKey } = getEnvConfig();

export const isSupabaseConfigured = Boolean(
  supabaseUrl && /^https?:\/\//i.test(supabaseUrl)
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
  return supabase;
}
