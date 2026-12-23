import { isSupabaseConfigured, readEnv } from '../env';

describe('env', () => {
  it('treats missing or placeholder settings as not configured', () => {
    expect(isSupabaseConfigured(readEnv({}))).toBe(false);
    expect(
      isSupabaseConfigured(
        readEnv({
          EXPO_PUBLIC_SUPABASE_URL: 'https://your-project-ref.supabase.co',
          EXPO_PUBLIC_SUPABASE_ANON_KEY: 'your-anon-key',
        }),
      ),
    ).toBe(false);
  });

  it('accepts real-looking settings', () => {
    const env = readEnv({
      EXPO_PUBLIC_SUPABASE_URL: ' https://abcd1234.supabase.co ',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiJ9.test',
    });
    expect(env.supabaseUrl).toBe('https://abcd1234.supabase.co');
    expect(isSupabaseConfigured(env)).toBe(true);
  });
});
