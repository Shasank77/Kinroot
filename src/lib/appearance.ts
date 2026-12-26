import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance, Platform } from 'react-native';

/** Light, dark, or the same as the device. */
export type AppearanceChoice = 'system' | 'light' | 'dark';

export const APPEARANCE_LABELS: Record<AppearanceChoice, string> = { system: 'Same as this device', light: 'Light', dark: 'Dark' };

/** The script in +html.tsx reads this key too. */
const STORAGE_KEY = 'kinroot-appearance';

/** What is behind the page, for the web page itself. The same as in +html.tsx. */
const PAGE = { light: '#F8FAFC', dark: '#0B1220' };

let choice: AppearanceChoice = 'system';
const listeners = new Set<() => void>();

function parse(raw: string | null): AppearanceChoice {
  return raw === 'light' || raw === 'dark' ? raw : 'system';
}

function apply(next: AppearanceChoice) {
  choice = next;
  if (Platform.OS === 'web') {
    if (next === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = next;
    // The colour a phone gives the bar around the page.
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      const own = meta.getAttribute('media')?.includes('dark') ? 'dark' : 'light';
      meta.setAttribute('content', PAGE[next === 'system' ? own : next]);
    });
  } else {
    // Also changes the phone's own date pickers and questions.
    Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
  }
  listeners.forEach((listener) => listener());
}

// Read once, when the app starts. A browser can answer straight away, so the page never starts in the wrong colours.
if (Platform.OS === 'web') {
  if (typeof window !== 'undefined') {
    try {
      const saved = parse(window.localStorage.getItem(STORAGE_KEY));
      if (saved !== 'system') apply(saved);
    } catch {
      // Storage can be turned off. The device's setting still works.
    }
  }
} else {
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (parse(raw) !== choice) apply(parse(raw));
    })
    .catch(() => undefined);
}

/** Kept on this device only, because a phone and a computer can suit different choices. */
export function setAppearance(next: AppearanceChoice) {
  apply(next);
  AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
}

export function useAppearance(): AppearanceChoice {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => choice,
    () => 'system',
  );
}
