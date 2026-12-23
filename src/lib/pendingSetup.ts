import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { parsePendingSetup, type PendingSetup } from '@/domain/signIn';

const STORAGE_KEY = 'kinroot-pending-setup';

/** Saved on the phone, because people leave the app to read the code in their email. */
export async function savePendingSetup(setup: Omit<PendingSetup, 'savedAt'>): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...setup, savedAt: Date.now() }));
}

export async function clearPendingSetup(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

/** Undefined while loading, then the details typed before signing in, or null. */
export function usePendingSetup(email: string | undefined): PendingSetup | null | undefined {
  const [pending, setPending] = useState<PendingSetup | null>();
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .catch(() => null)
      .then((raw) => {
        if (active) setPending(parsePendingSetup(raw, email, Date.now()));
      });
    return () => {
      active = false;
    };
  }, [email]);
  return pending;
}
