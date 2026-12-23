import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

let started = false;

/**
 * Tells React Query when the phone goes on or offline, so loads wait and
 * changes queue up instead of failing. The web uses the browser's own
 * online events, which React Query already listens to.
 */
export function startOnlineTracking(): void {
  if (started || Platform.OS === 'web') return;
  started = true;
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
