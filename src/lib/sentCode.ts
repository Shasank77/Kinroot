import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';

import { parseSentCode, type SentCode } from '@/domain/signIn';

const STORAGE_KEY = 'kinroot-sent-code';

/** Saved on the phone, because an iPhone can restart the app while someone reads their email. */
export async function saveSentCode(sent: Omit<SentCode, 'sentAt'>): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...sent, sentAt: Date.now() })).catch(() => undefined);
}

export async function clearSentCode(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
}

export async function readSentCode(): Promise<SentCode | null> {
  return parseSentCode(await AsyncStorage.getItem(STORAGE_KEY).catch(() => null), Date.now());
}

/** The code someone is waiting to type in, looked up each time the page is opened or returned to. */
export function useSentCode(): SentCode | null {
  const [sent, setSent] = useState<SentCode | null>(null);
  // Not useFocusEffect: that stays quiet when a redirect opened the page.
  const focused = useIsFocused();
  useEffect(() => {
    let active = true;
    readSentCode().then((found) => {
      if (active) setSent(found);
    });
    return () => {
      active = false;
    };
  }, [focused]);
  return sent;
}
