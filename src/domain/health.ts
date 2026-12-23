/**
 * My Health: workouts in the free gaps of the day, a one-tap energy check,
 * daily habits and a sleep window that moves around shifts. All of it is
 * private to the person. There is no weight, calorie or body tracking.
 */
import { addDays, startOfDay } from './recurrence';
import { formatClock, formatDayLabel, type TimelineItem } from './timeline';

const MINUTE = 60_000;

export type EnergyLevel = 'high' | 'steady' | 'low';
export type Habit = 'water' | 'stretch' | 'sleep';

export const ENERGY_LEVELS: { value: EnergyLevel; label: string }[] = [
  { value: 'high', label: 'High' },
  { value: 'steady', label: 'Steady' },
  { value: 'low', label: 'Low' },
];

export const HABITS: { habit: Habit; label: string }[] = [
  { habit: 'water', label: 'Water' },
  { habit: 'stretch', label: 'Stretch' },
  { habit: 'sleep', label: 'Slept enough' },
];

export interface HealthSettings {
  /** Usual bedtime, HH:MM. */
  bedtime: string;
  sleepMinutes: number;
  muteWhileAsleep: boolean;
}

export const DEFAULT_HEALTH_SETTINGS: HealthSettings = { bedtime: '22:30', sleepMinutes: 480, muteWhileAsleep: false };

export interface HealthDay {
  energy: EnergyLevel | null;
  habits: Habit[];
}

export interface Workout {
  id: string;
  memberId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  doneAt: string | null;
}

export type WorkoutInput = Pick<Workout, 'title' | 'startsAt' | 'endsAt' | 'doneAt'>;

export interface Interval {
  start: Date;
  end: Date;
}

// ---------------------------------------------------------------------------
// Busy times
// ---------------------------------------------------------------------------

/** How long something with no end time is taken to last. */
const UNKNOWN_LENGTH = 30 * MINUTE;

/** Times the person can't work out: their work and plans that involve them. All-day items leave the day free. */
export function busyTimes(items: TimelineItem[], meId: string): Interval[] {
  return items
    .filter((i) => !i.allDay && i.kind !== 'birthday')
    // An event with nobody picked is for the whole household.
    .filter((i) => i.memberIds.includes(meId) || i.helperId === meId || (i.kind === 'event' && i.memberIds.length === 0))
    .map((i) => ({ start: i.start, end: i.end ?? new Date(i.start.getTime() + UNKNOWN_LENGTH) }));
}

/** Routine steps the person helps with, on the given day. */
export function helpingTimes(day: Date, steps: { atTime: string | null; helperMemberId: string | null }[], meId: string): Interval[] {
  return steps
    .filter((s) => s.helperMemberId === meId && s.atTime)
    .map((s) => {
      const start = timeOn(day, s.atTime!);
      return { start, end: new Date(start.getTime() + 15 * MINUTE) };
    });
}

function timeOn(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

/** Free time inside [from, to) once the busy times are taken out. */
export function freeTimes(from: Date, to: Date, busy: Interval[]): Interval[] {
  const free: Interval[] = [];
  let cursor = from.getTime();
  for (const b of [...busy].sort((a, c) => a.start.getTime() - c.start.getTime())) {
    if (b.end.getTime() <= cursor) continue;
    if (b.start.getTime() >= to.getTime()) break;
    if (b.start.getTime() > cursor) free.push({ start: new Date(cursor), end: b.start });
    cursor = b.end.getTime();
  }
  if (cursor < to.getTime()) free.push({ start: new Date(cursor), end: to });
  return free;
}

function padded(times: Interval[], minutes: number): Interval[] {
  return times.map((t) => ({ start: new Date(t.start.getTime() - minutes * MINUTE), end: new Date(t.end.getTime() + minutes * MINUTE) }));
}

// ---------------------------------------------------------------------------
// Workout gaps
// ---------------------------------------------------------------------------

export const MIN_WORKOUT_MINUTES = 20;
export const MAX_WORKOUT_MINUTES = 45;
const EASY_MINUTES = 15;
/** Time to get between things, kept free on each side of a plan. */
const BUFFER_MINUTES = 15;
const EARLIEST_HOUR = 6;
const LATEST_HOUR = 21;
/** With the whole morning free, suggest this rather than the earliest minute. */
const EASY_MORNING_HOUR = 7;

export interface WorkoutGap {
  start: Date;
  end: Date;
  minutes: number;
  title: string;
}

/**
 * The best time for a workout on each day from `from`: the first free gap
 * long enough, between 6 am and 9 pm and outside sleep. Days that already
 * have a workout are skipped. When today's energy is Low, today's
 * suggestion is a short walk or stretch.
 */
export function findWorkoutGaps(
  now: Date,
  from: Date,
  days: number,
  data: { busy: Interval[]; sleep: Interval[]; workouts: Pick<Workout, 'startsAt' | 'endsAt'>[]; energyToday: EnergyLevel | null },
): WorkoutGap[] {
  const gaps: WorkoutGap[] = [];
  const blocked = [...padded(data.busy, BUFFER_MINUTES), ...data.sleep];
  for (let i = 0; i < days; i += 1) {
    const day = addDays(startOfDay(from), i);
    const next = addDays(day, 1);
    if (data.workouts.some((w) => new Date(w.startsAt) >= day && new Date(w.startsAt) < next)) continue;

    const isToday = now >= day && now < next;
    const easy = isToday && data.energyToday === 'low';
    const least = easy ? EASY_MINUTES : MIN_WORKOUT_MINUTES;
    const open = new Date(day.getFullYear(), day.getMonth(), day.getDate(), EARLIEST_HOUR);
    const close = new Date(day.getFullYear(), day.getMonth(), day.getDate(), LATEST_HOUR);
    // Ten minutes from now at the soonest, to get ready.
    const earliest = new Date(Math.max(open.getTime(), now.getTime() + 10 * MINUTE));
    if (earliest >= close) continue;

    for (const free of freeTimes(earliest, close, blocked)) {
      const relaxed = new Date(day.getFullYear(), day.getMonth(), day.getDate(), EASY_MORNING_HOUR);
      let start = roundUp(free.start);
      if (start < relaxed && relaxed.getTime() + MAX_WORKOUT_MINUTES * MINUTE <= free.end.getTime()) start = relaxed;
      const room = Math.floor((free.end.getTime() - start.getTime()) / MINUTE / 5) * 5;
      if (room < least) continue;
      const minutes = easy ? EASY_MINUTES : Math.min(MAX_WORKOUT_MINUTES, room);
      gaps.push({
        start,
        end: new Date(start.getTime() + minutes * MINUTE),
        minutes,
        title: easy ? EASY_TITLE : 'Workout',
      });
      break;
    }
  }
  return gaps;
}

export const EASY_TITLE = 'Easy walk or stretch';

function roundUp(date: Date): Date {
  const step = 5 * MINUTE;
  return new Date(Math.ceil(date.getTime() / step) * step);
}

/** A planned workout made easier: a 15 minute walk or stretch at the same start. */
export function easierVersion(workout: Workout): WorkoutInput {
  const start = new Date(workout.startsAt);
  return {
    title: EASY_TITLE,
    startsAt: workout.startsAt,
    endsAt: new Date(start.getTime() + EASY_MINUTES * MINUTE).toISOString(),
    doneAt: workout.doneAt,
  };
}

/** Planned for today, not done, and longer than a walk or stretch: worth easing on a low day. */
export function canEase(workout: Workout, now: Date): boolean {
  const start = new Date(workout.startsAt);
  return (
    !workout.doneAt &&
    startOfDay(start).getTime() === startOfDay(now).getTime() &&
    new Date(workout.endsAt).getTime() - start.getTime() > EASY_MINUTES * MINUTE
  );
}

/**
 * Who may leave the person minding the kids: every other adult is at work
 * for part of the gap, and there are kids at home. Null when that isn't so.
 */
export function adultsAwayDuring(
  gap: Interval,
  items: TimelineItem[],
  members: { id: string; name: string; kind: string }[],
  meId: string,
): string[] | null {
  if (!members.some((m) => m.kind === 'kid')) return null;
  const others = members.filter((m) => m.kind === 'adult' && m.id !== meId);
  const away = others.filter((m) =>
    items.some((i) => i.kind === 'work' && i.memberIds.includes(m.id) && i.start < gap.end && (i.end ?? i.start) > gap.start),
  );
  return others.length > 0 && away.length === others.length ? away.map((m) => m.name) : null;
}

/** "2 of 3 done", or what to say when nothing is planned. */
export function weekProgress(workouts: Workout[]): string {
  if (workouts.length === 0) return 'Nothing planned yet';
  return `${workouts.filter((w) => w.doneAt).length} of ${workouts.length} done`;
}

export function workoutMinutes(workout: Pick<Workout, 'startsAt' | 'endsAt'>): number {
  return Math.round((new Date(workout.endsAt).getTime() - new Date(workout.startsAt).getTime()) / MINUTE);
}

/** The person's own workouts as timeline items, for their eyes only. */
export function workoutsToItems(workouts: Workout[], colour: string): TimelineItem[] {
  return workouts.map((w) => ({
    key: `workout:${w.id}`,
    kind: 'workout',
    title: w.doneAt ? `${w.title} (done)` : w.title,
    start: new Date(w.startsAt),
    end: new Date(w.endsAt),
    allDay: false,
    memberIds: [w.memberId],
    colour,
    workoutId: w.id,
  }));
}

// ---------------------------------------------------------------------------
// Sleep window
// ---------------------------------------------------------------------------

/** Getting ready, travel and winding down, kept free on each side of a shift. */
const SHIFT_BUFFER_MINUTES = 60;
/** Nights are looked at from 6 pm to 6 pm, so sleep after a night shift belongs to the night before. */
const NIGHT_STARTS_HOUR = 18;

export interface SleepWindow extends Interval {
  /** Moved or shortened to fit around work. */
  aroundWork: boolean;
  /** Less than the person wants, because work leaves no longer stretch. */
  short: boolean;
}

/**
 * A sleep window for each night from `from`: the person's usual bedtime,
 * or, when work is in the way, the closest time with enough room. If no
 * stretch is long enough it takes the longest one.
 */
export function sleepWindows(from: Date, nights: number, work: Interval[], settings: Pick<HealthSettings, 'bedtime' | 'sleepMinutes'>): SleepWindow[] {
  const length = settings.sleepMinutes * MINUTE;
  const [hour] = settings.bedtime.split(':').map(Number);
  const blocked = padded(work, SHIFT_BUFFER_MINUTES);
  const windows: SleepWindow[] = [];

  for (let i = 0; i < nights; i += 1) {
    const day = addDays(startOfDay(from), i);
    const nightStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), NIGHT_STARTS_HOUR);
    const nightEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, NIGHT_STARTS_HOUR);
    // A bedtime like 12:30 am is after midnight.
    const usual = timeOn(hour < NIGHT_STARTS_HOUR ? addDays(day, 1) : day, settings.bedtime).getTime();

    let best: { start: number; end: number; distance: number } | null = null;
    for (const free of freeTimes(nightStart, nightEnd, blocked)) {
      const room = free.end.getTime() - free.start.getTime();
      const take = Math.min(room, length);
      const start = Math.min(Math.max(usual, free.start.getTime()), free.end.getTime() - take);
      const candidate = { start, end: start + take, distance: Math.abs(start - usual) };
      const longer = best ? take - (best.end - best.start) : 1;
      if (!best || longer > 0 || (longer === 0 && candidate.distance < best.distance)) best = candidate;
    }
    if (!best) continue;
    windows.push({
      start: new Date(best.start),
      end: new Date(best.end),
      aroundWork: best.start !== usual || best.end - best.start < length,
      short: best.end - best.start < length,
    });
  }
  return windows;
}

/** The sleep the person is in, or the next one. */
export function nextSleep(windows: SleepWindow[], now: Date): SleepWindow | null {
  return windows.find((w) => w.end > now) ?? null;
}

/** "Tonight, 10:30 pm to 6:30 am" or "Thu 24 Dec, 7:00 am to 3:00 pm". */
export function describeWindow(window: Interval, now: Date): string {
  const label = formatDayLabel(window.start, now);
  const day = label === 'Today' && window.start.getHours() >= NIGHT_STARTS_HOUR ? 'Tonight' : label;
  return `${day}, ${formatClock(window.start)} to ${formatClock(window.end)}`;
}

/** "8 hours", "6 hours 30 min". */
export function formatLength(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return [h ? `${h} ${h === 1 ? 'hour' : 'hours'}` : null, m || !h ? `${m} min` : null].filter(Boolean).join(' ');
}

/**
 * Moves phone reminders out of the person's sleep. A morning brief waits
 * until they wake, the same day; an evening look at tomorrow is dropped,
 * because the next brief covers it.
 */
export function muteDuringSleep<T extends { identifier: string; at: Date }>(planned: T[], windows: Interval[]): T[] {
  return planned.flatMap((p) => {
    const asleep = windows.find((w) => p.at >= w.start && p.at < w.end);
    if (!asleep) return [p];
    const sameDay = startOfDay(asleep.end).getTime() === startOfDay(p.at).getTime();
    return p.identifier.includes('morning') && sameDay ? [{ ...p, at: asleep.end }] : [];
  });
}
