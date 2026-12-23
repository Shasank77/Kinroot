import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { env, isSupabaseConfigured } from './env';

/**
 * The single Supabase client for the app, or null until the project's URL
 * and anon key are set in .env (see docs/setup.md). Screens check for null
 * and show sample data instead, so the app still runs before setup.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured(env)
  ? createClient(env.supabaseUrl!, env.supabaseAnonKey!, {
      auth: {
        // On the web, supabase-js uses localStorage by itself. During the
        // web build's server render there is no window, so store nothing.
        storage: Platform.OS === 'web' ? undefined : AsyncStorage,
        autoRefreshToken: true,
        persistSession: Platform.OS !== 'web' || typeof window !== 'undefined',
        detectSessionInUrl: Platform.OS === 'web',
      },
    })
  : null;

export const isBackendReady = supabase !== null;
