import { useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';

const neverChanges = () => () => undefined;

/**
 * Room for the menu down the side and two columns, as on a computer. Web pages are pre-rendered
 * for a phone, so the first web render is narrow too, or React finds a page it didn't expect.
 */
export function useWide(): boolean {
  const started = useSyncExternalStore(neverChanges, () => true, () => false);
  return useWindowDimensions().width >= 1024 && started;
}
