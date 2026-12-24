import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { FriendlyError } from '@/data/types';
import { sendCodeMessage } from '@/domain/signIn';

import { clearMoneySettings } from './moneySettings';
import { clearPendingSetup } from './pendingSetup';
import { clearPhoneSettings } from './phoneCalendar';
import { clearPhoneHealthChoices } from './phoneHealth';
import { clearReminderNotifications } from './notifications';
import { unregisterForPush } from './push';
import { supabase } from './supabase';
import { endTour } from './tour';

interface AuthState {
  /** False until the saved session has been read. */
  ready: boolean;
  session: Session | null;
  /** True when there is no backend and the app shows sample data. */
  sampleMode: boolean;
  /** True once someone without a backend chooses to look around the sample data. */
  exploring: boolean;
  explore(): void;
  /** Leaves the sample data and goes back to the welcome page. */
  stopExploring(): void;
  /** Emails a 6-digit code. Only makes a new account when createAccount is true. */
  sendCode(email: string, options: { createAccount: boolean }): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
}

const NOT_CONNECTED = "This copy of Kinroot isn't connected to accounts yet, so signing in won't work.";

const AuthContext = createContext<AuthState | null>(null);

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

/**
 * Sign-in with a 6-digit code sent by email, so nobody needs a password.
 * Google and Apple sign-in join this later.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(supabase === null);
  const [exploring, setExploring] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      session,
      sampleMode: supabase === null,
      exploring,
      explore: () => setExploring(supabase === null),
      stopExploring: () => {
        endTour();
        setExploring(false);
      },
      async sendCode(email, { createAccount }) {
        if (!supabase) throw new FriendlyError(NOT_CONNECTED);
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { shouldCreateUser: createAccount },
        });
        if (error) throw new FriendlyError(sendCodeMessage(error.code, createAccount));
      },
      async verifyCode(email, code) {
        if (!supabase) throw new FriendlyError(NOT_CONNECTED);
        const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
        if (error) throw new FriendlyError('That code did not work. Check it, or ask for a new one.');
      },
      async signOut() {
        endTour();
        await clearPendingSetup().catch(() => undefined);
        await clearPhoneSettings().catch(() => undefined);
        await clearPhoneHealthChoices().catch(() => undefined);
        await unregisterForPush().catch(() => undefined);
        await clearReminderNotifications().catch(() => undefined);
        await clearMoneySettings().catch(() => undefined);
        // Signs out everywhere. Offline that fails and would leave this phone
        // signed in, so then sign out this device, which needs no connection.
        const { error } = (await supabase?.auth.signOut()) ?? { error: null };
        if (error) await supabase?.auth.signOut({ scope: 'local' });
      },
    }),
    [ready, session, exploring],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
