// This is a .tsx file because its web version is: Metro would pick a .ts file over a .web.tsx one.
import { useState, type ComponentRef, type RefObject } from 'react';
import type { ScrollView } from 'react-native';

import { SHOW_AT_LEAST_MS, type PullToRefresh } from './refreshing';

/** Pulling the page down loads everything on it again. Phones draw it themselves. */
export function usePullToRefresh(_scroll: RefObject<ComponentRef<typeof ScrollView> | null>, refresh: () => Promise<unknown>, enabled: boolean): PullToRefresh {
  const [refreshing, setRefreshing] = useState(false);
  if (!enabled) return {};
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([refresh(), new Promise((resolve) => setTimeout(resolve, SHOW_AT_LEAST_MS))]);
    setRefreshing(false);
  };
  return { native: { refreshing, onRefresh } };
}
