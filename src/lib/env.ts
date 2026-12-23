/**
 * Public settings read at build time. Expo only exposes variables that
 * start with EXPO_PUBLIC_, and they end up inside the app, so never put a
 * secret here: the Supabase anon key is safe because row-level security
 * protects every table.
 */
export interface PublicEnv {
  supabaseUrl: string | undefined;
  supabaseAnonKey: string | undefined;
}

export function readEnv(source: Record<string, string | undefined> = process.env): PublicEnv {
  return {
    supabaseUrl: clean(source.EXPO_PUBLIC_SUPABASE_URL),
    supabaseAnonKey: clean(source.EXPO_PUBLIC_SUPABASE_ANON_KEY),
  };
}

/** True once real Supabase settings are present (not the .env.example placeholders). */
export function isSupabaseConfigured(env: PublicEnv): boolean {
  const { supabaseUrl, supabaseAnonKey } = env;
  if (!supabaseUrl || !supabaseAnonKey) return false;
  if (supabaseUrl.includes('your-project-ref') || supabaseAnonKey.startsWith('your-')) return false;
  return /^https?:\/\//.test(supabaseUrl);
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

// Expo inlines EXPO_PUBLIC_ variables only when they are read by name.
export const env: PublicEnv = readEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});
