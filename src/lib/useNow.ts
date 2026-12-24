import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { startOfDay } from '@/domain/recurrence';

const MINUTE = 60_000;

/** Calls back as each minute starts and when the app comes back to the front. */
function everyMinute(callback: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const schedule = () => {
    timer = setTimeout(tick, MINUTE - (Date.now() % MINUTE));
  };
  const tick = () => {
    clearTimeout(timer);
    callback();
    schedule();
  };
  schedule();
  // Phones pause timers in the background.
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') tick();
  });
  return () => {
    clearTimeout(timer);
    subscription.remove();
  };
}

/** The current time, updated as each minute starts and when the app comes back to the front. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => everyMinute(() => setNow(new Date())), []);
  return now;
}

/** The start of today. Changes only when the day does, so a screen left open overnight moves on. */
export function useToday(): Date {
  const [today, setToday] = useState(() => startOfDay(new Date()));
  useEffect(
    () =>
      everyMinute(() => {
        const day = startOfDay(new Date());
        setToday((last) => (last.getTime() === day.getTime() ? last : day));
      }),
    [],
  );
  return today;
}
