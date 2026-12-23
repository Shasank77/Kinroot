import type { PhoneHealthSource } from './types';

/** The web has no health store to read. source.ios.ts and source.android.ts do. */
export const source: PhoneHealthSource = {
  store: async () => 'unavailable',
  ask: async () => false,
  read: async () => ({ steps: null, sleepMinutes: null, activeMinutes: null }),
};
