import { useCallback, useEffect, useRef } from 'react';

/** Long enough to finish typing a time. */
const WAIT_MS = 700;

/** Saves the latest value a moment after the last change, or straight away when the page closes. */
export function useAutoSave<T>(save: (value: T) => void): (value: T) => void {
  const latest = useRef(save);
  const waiting = useRef<{ value: T; timer: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => {
    latest.current = save;
  });
  const flush = useCallback(() => {
    if (!waiting.current) return;
    const { value, timer } = waiting.current;
    clearTimeout(timer);
    waiting.current = null;
    latest.current(value);
  }, []);
  useEffect(() => flush, [flush]);
  return useCallback(
    (value: T) => {
      if (waiting.current) clearTimeout(waiting.current.timer);
      waiting.current = { value, timer: setTimeout(flush, WAIT_MS) };
    },
    [flush],
  );
}
