import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.MODE === 'test' ? undefined : import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.MODE === 'test' ? undefined : import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && publishableKey);
export const supabase =
  url && publishableKey
    ? createClient(url, publishableKey, {
        auth: {
          autoRefreshToken: true,
          detectSessionInUrl: true,
          persistSession: true,
        },
      })
    : null;
