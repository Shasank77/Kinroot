/**
 * Rotating rosters: a pattern of days, such as 4 on and 4 off, that repeats
 * from its first day whatever the day of the week.
 */
import { addDays, startOfDay } from './recurrence';

export type RosterShift = 'D' | 'A' | 'N';
/** One day of a pattern. O is a day off. */
export type RosterDay = RosterShift | 'O';

export interface ShiftTimes {
  start: string; // HH:MM
  end: string; // HH:MM, at or before the start means the next day
}

export interface Roster {
  /** One letter for each day, such as DDNNOOOO. */
  cycle: string;
  /** For the kinds of shift in the cycle. */
  times: Partial<Record<RosterShift, ShiftTimes>>;
}

export const MIN_CYCLE = 2;
export const MAX_CYCLE = 56;

export const ROSTER_SHIFTS: RosterShift[] = ['D', 'A', 'N'];

export const ROSTER_SHIFT_LABELS: Record<RosterShift, string> = { D: 'Day shift', A: 'Afternoon shift', N: 'Night shift' };

/** Short enough for a small square in a week. */
export const ROSTER_DAY_LABELS: Record<RosterDay, string> = { D: 'Day', A: 'Aft', N: 'Night', O: 'Off' };

export const USUAL_ROSTER_TIMES: Record<RosterShift, ShiftTimes> = {
  D: { start: '07:00', end: '19:00' },
  A: { start: '14:00', end: '22:00' },
  N: { start: '19:00', end: '07:00' },
};

/** Common patterns, ready to tap. */
export const ROSTER_PRESETS: { cycle: string; label: string }[] = [
  ...['DDDDOOOO', 'DDNNOOOO', 'DDDDOOOONNNNOOOO', 'DDDDDDDOOOOOOO', 'DDDDDDDDOOOOOO', 'DDDDDDDDDDDDDDOOOOOOO'].map((cycle) => ({
    cycle,
    label: describeCycle(cycle),
  })),
  { cycle: 'DDOODDDOODDOOO', label: '2, 2, 3 rotation' },
];

/** The kinds of shift a cycle has, in the order of the day. */
export function shiftsIn(cycle: string): RosterShift[] {
  return ROSTER_SHIFTS.filter((s) => cycle.includes(s));
}

/** "4 on, 4 off", "2 days, 2 nights, 4 off", or "14-day roster" for patterns too long to say. */
export function describeCycle(cycle: string): string {
  const runs = cycle.match(/D+|A+|N+|O+/g) ?? [];
  if (runs.length > 4) return `${cycle.length}-day roster`;
  const one = shiftsIn(cycle).length === 1;
  const words: Record<RosterShift, string> = { D: 'day', A: 'afternoon', N: 'night' };
  return runs
    .map((run) => {
      const day = run[0] as RosterDay;
      if (day === 'O') return `${run.length} off`;
      return one ? `${run.length} on` : `${run.length} ${words[day]}${run.length === 1 ? '' : 's'}`;
    })
    .join(', ');
}

/** What a day of the roster is, counted from its first day. */
export function rosterDayOn(cycle: string, firstDay: Date, day: Date): RosterDay {
  return cycle[cyclePosition(cycle, firstDay, day)] as RosterDay;
}

/** The first day, on or after `from`, that a round of the roster starts. */
export function nextRoundStart(cycle: string, firstDay: Date, from: Date): Date {
  if (from <= firstDay) return startOfDay(firstDay);
  const position = cyclePosition(cycle, firstDay, from);
  return addDays(startOfDay(from), position === 0 ? 0 : cycle.length - position);
}

/** Tapping a day while making a pattern goes through the kinds of shift. */
export function nextRosterDay(day: RosterDay): RosterDay {
  const order: RosterDay[] = ['O', 'D', 'A', 'N'];
  return order[(order.indexOf(day) + 1) % order.length];
}

/** The two kinds of shift where one ends after the next day's has started, or null. */
export function clashingShifts(cycle: string, times: Partial<Record<RosterShift, ShiftTimes>>): [RosterShift, RosterShift] | null {
  for (let i = 0; i < cycle.length; i++) {
    const now = cycle[i] as RosterDay;
    const next = cycle[(i + 1) % cycle.length] as RosterDay;
    if (now === 'O' || next === 'O') continue;
    const a = times[now];
    const b = times[next];
    if (a && b && a.end <= a.start && b.start < a.end) return [now, next];
  }
  return null;
}

function cyclePosition(cycle: string, firstDay: Date, day: Date): number {
  // Rounded, because a day is an hour longer or shorter when daylight saving changes.
  const days = Math.round((startOfDay(day).getTime() - startOfDay(firstDay).getTime()) / 86_400_000);
  return ((days % cycle.length) + cycle.length) % cycle.length;
}
