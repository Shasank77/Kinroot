/** Steps, sleep and active minutes read from Apple Health or Health Connect. */
import type { Interval } from './health';

const MINUTE = 60_000;
/** Waking for less than this is still the same sleep. */
const SAME_SLEEP_GAP = 120 * MINUTE;

/** Null means the phone gave nothing: no data yet, or not allowed. */
export interface PhoneHealthDay {
  steps: number | null;
  sleepMinutes: number | null;
  activeMinutes: number | null;
}

export interface PhoneHealthChoices {
  /** Show this phone's steps and sleep on the Health tab. */
  enabled: boolean;
  /** Add this person's active minutes to family challenges by itself. */
  shareMinutes: boolean;
}

export const NO_PHONE_HEALTH: PhoneHealthChoices = { enabled: false, shareMinutes: false };

export function parsePhoneHealthChoices(saved: string | null): PhoneHealthChoices {
  try {
    const value = JSON.parse(saved ?? '{}');
    return { enabled: value?.enabled === true, shareMinutes: value?.shareMinutes === true };
  } catch {
    return NO_PHONE_HEALTH;
  }
}

/**
 * Minutes asleep in the sleeps that ended on this day, so last night counts
 * today, and so does sleep after a night shift. A phone and a watch often
 * record the same sleep, so time covered twice counts once.
 */
export function sleepMinutesFor(day: Date, asleep: Interval[]): number | null {
  const nextDay = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
  const sleeps: { end: number; minutes: number }[] = [];
  const sorted = asleep
    .map((i) => ({ start: i.start.getTime(), end: i.end.getTime() }))
    .filter((i) => i.end > i.start)
    .sort((a, b) => a.start - b.start);
  for (const { start, end } of sorted) {
    const last = sleeps[sleeps.length - 1];
    if (last && start - last.end < SAME_SLEEP_GAP) {
      last.minutes += Math.max(0, end - Math.max(start, last.end)) / MINUTE;
      last.end = Math.max(last.end, end);
    } else {
      sleeps.push({ end, minutes: (end - start) / MINUTE });
    }
  }
  const total = sleeps.filter((s) => s.end > day.getTime() && s.end <= nextDay).reduce((sum, s) => sum + s.minutes, 0);
  return total > 0 ? Math.round(total) : null;
}
