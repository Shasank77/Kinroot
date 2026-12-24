import { useSyncExternalStore } from 'react';

let on = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  on = next;
  listeners.forEach((listener) => listener());
}

/** Shows the quick tour over the tabs, once they are open. */
export const startTour = () => set(true);
export const endTour = () => set(false);

export function useTourOn(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => on,
    () => false,
  );
}
