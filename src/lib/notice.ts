import { useSyncExternalStore } from 'react';

const SHOW_FOR_MS = 4000;
/** Time to read it, find the button and tap it. */
const SHOW_ACTION_FOR_MS = 10_000;

export interface Notice {
  message: string;
  /** One thing to do about it, such as Undo. */
  action?: { label: string; onPress(): void };
}

let current: Notice | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(notice: Notice | null) {
  current = notice;
  listeners.forEach((listener) => listener());
}

/** Shows a short message at the top of the app, such as "Dinner saved", for a few seconds. */
export function showNotice(message: string, action?: Notice['action']) {
  clearTimeout(timer);
  set({ message, action });
  timer = setTimeout(() => set(null), action ? SHOW_ACTION_FOR_MS : SHOW_FOR_MS);
}

export function hideNotice() {
  clearTimeout(timer);
  set(null);
}

export function useNotice(): Notice | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => null,
  );
}
