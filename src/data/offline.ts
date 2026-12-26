/**
 * Offline mode: the app keeps the last loaded household data on the phone,
 * shows it when there's no connection, and sends changes made offline once
 * the connection is back. When two people change the same plan, the second
 * is asked before replacing the first; shopping ticks and routine ticks are per item, so two people
 * ticking at once never clash.
 */

import type { QueryClient } from '@tanstack/react-query';

/** Bump when cached data changes shape, so old caches are dropped. */
export const CACHE_VERSION = '4';

/** How long saved data is kept for offline use. */
export const CACHE_MAX_AGE = 7 * 24 * 3_600_000;

export const CACHE_STORAGE_KEY = 'kinroot-offline-cache';

const TYPE_TAG = '__kinroot';

/** Turns the cache into text. Plain JSON would save a Map or a Set as an empty object. */
export function serialiseCache(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v instanceof Map) return { [TYPE_TAG]: 'map', values: [...v] };
    if (v instanceof Set) return { [TYPE_TAG]: 'set', values: [...v] };
    return v;
  });
}

/** Reads what serialiseCache wrote. */
export function deserialiseCache<T>(text: string): T {
  return JSON.parse(text, (_key, v) => {
    if (v?.[TYPE_TAG] === 'map') return new Map(v.values);
    if (v?.[TYPE_TAG] === 'set') return new Set(v.values);
    return v;
  }) as T;
}

interface QueryLike {
  queryKey: readonly unknown[];
  state: { data?: unknown };
}

/**
 * Saves loaded household data only, also when loading it again has failed,
 * so opening offline doesn't lose what was saved. Skips anything read
 * from the phone.
 */
export function shouldPersistQuery(query: QueryLike): boolean {
  const name = query.queryKey[0];
  // Phone calendar events, steps and sleep, and money settings are read fresh from the phone each time.
  return query.state.data !== undefined && typeof name === 'string' && name !== 'phone' && name !== 'money';
}

/** The cache from another person's sign-in is never shown. */
export function cacheBuster(userId: string | null | undefined): string {
  return `${CACHE_VERSION}:${userId ?? 'signed-out'}`;
}

/** What the offline banner says, or null when there's nothing to say. */
export function offlineMessage(online: boolean, waiting: number): string | null {
  const changes = waiting === 1 ? '1 change' : `${waiting} changes`;
  if (!online) {
    return waiting > 0
      ? `You’re offline. ${changes} will send when you’re back online, as long as Kinroot stays open.`
      : `You’re offline. You’re seeing what was last saved on this phone.`;
  }
  return waiting > 0 ? `Sending ${changes}…` : null;
}

/** What someone without a household still needs. */
const KEPT_WITHOUT_HOUSEHOLD = new Set(['my-household', 'how-i-left', 'invites', 'account', 'plan', 'holidays', 'money', 'phone']);

/**
 * When the server says a person who had a household has none, drops everything
 * loaded from it, on screen and saved. Returns a function that stops watching.
 */
export function forgetHouseholdWhenRemoved(client: QueryClient, onRemoved: () => void): () => void {
  const cache = client.getQueryCache();
  return cache.subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    if (event.query.queryKey[0] !== 'my-household' || event.query.state.data !== null) return;
    const loaded = cache.getAll().filter((q) => !KEPT_WITHOUT_HOUSEHOLD.has(String(q.queryKey[0])));
    if (loaded.length === 0) return;
    loaded.forEach((q) => cache.remove(q));
    onRemoved();
  });
}
