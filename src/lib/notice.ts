import { useSyncExternalStore } from 'react';

const SHOW_FOR_MS = 4000;

let current: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(message: string | null) {
  current = message;
  listeners.forEach((listener) => listener());
}

/** Shows a short message at the bottom of the app, such as "Dinner saved", for a few seconds. */
export function showNotice(message: string) {
  clearTimeout(timer);
  set(message);
  timer = setTimeout(() => set(null), SHOW_FOR_MS);
}

export function useNotice(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => null,
  );
}
