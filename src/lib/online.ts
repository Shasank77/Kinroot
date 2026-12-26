import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

let started = false;

/**
 * Tells React Query when the phone goes on or offline, so loads wait and
 * changes queue up instead of failing. The web uses the browser's own
 * online events. React Query stops listening to those while no page is
 * shown, such as on the error page, so this keeps it listening.
 */
export function startOnlineTracking(): void {
  if (started) return;
  started = true;
  if (Platform.OS === 'web') {
    onlineManager.subscribe(() => undefined);
    // It assumes a connection until something changes, and the web app can open without one.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) onlineManager.setOnline(false);
    return;
  }
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
  );
}

export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
    () => true,
  );
}
