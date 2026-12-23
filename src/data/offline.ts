/**
 * Offline mode: the app keeps the last loaded household data on the phone,
 * shows it when there's no connection, and sends changes made offline once
 * the connection is back. When two people change the same thing, the last
 * save wins; shopping ticks and routine ticks are per item, so two people
 * ticking at once never clash.
 */

/** Bump when cached data changes shape, so old caches are dropped. */
export const CACHE_VERSION = '2';

/** How long saved data is kept for offline use. */
export const CACHE_MAX_AGE = 7 * 24 * 3_600_000;

export const CACHE_STORAGE_KEY = 'kinroot-offline-cache';

interface QueryLike {
  queryKey: readonly unknown[];
  state: { status: string };
}

/** Saves loaded household data only; skips failed loads and anything read from the phone. */
export function shouldPersistQuery(query: QueryLike): boolean {
  const name = query.queryKey[0];
  // Phone calendar events, steps and sleep, and money settings are read fresh from the phone each time.
  return query.state.status === 'success' && typeof name === 'string' && name !== 'phone' && name !== 'money';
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
      ? `You're offline. ${changes} will send when you're back online, as long as Kinroot stays open.`
      : `You're offline. You're seeing what was last saved on this phone.`;
  }
  return waiting > 0 ? `Sending ${changes}…` : null;
}
