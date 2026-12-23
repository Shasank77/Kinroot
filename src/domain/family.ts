/** Kids' schedules with helpers, and daily routines for any dependent. */
import { toDateText } from './eventInput';
import type { ReminderSetting } from './reminders';

export interface Activity {
  id: string;
  householdId: string;
  memberId: string; // whose activity
  title: string;
  place: string | null;
  startsAt: string;
  endsAt: string | null;
  repeatRule: string | null;
  helperMemberId: string | null; // the adult or teen who helps
  notes: string | null;
  /** Where everyone on it starts with reminders. Empty follows the usual rule (sharedReminder). */
  reminder?: ReminderSetting | null;
}

export type ActivityInput = Omit<Activity, 'id' | 'householdId'>;

export interface RoutineItem {
  id: string;
  atTime: string | null; // HH:MM
  title: string;
  helperMemberId: string | null;
}

export interface Routine {
  id: string;
  householdId: string;
  memberId: string;
  name: string;
  daysOfWeek: number[]; // 0 = Sunday
  active: boolean;
  items: RoutineItem[];
}

export interface RoutineInput {
  memberId: string;
  name: string;
  daysOfWeek: number[];
  items: { atTime: string | null; title: string; helperMemberId: string | null }[];
}

export interface RoutineCheck {
  routineItemId: string;
  onDate: string; // YYYY-MM-DD
  doneBy: string | null;
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Active routines that run on the given day. */
export function routinesForDay(routines: Routine[], day: Date): Routine[] {
  return routines.filter((r) => r.active && r.daysOfWeek.includes(day.getDay()));
}

/** Items in time order; items with no time come last, in the order they were added. */
export function sortItems(items: RoutineItem[]): RoutineItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      if (a.item.atTime && b.item.atTime) return a.item.atTime.localeCompare(b.item.atTime) || a.index - b.index;
      if (a.item.atTime) return -1;
      if (b.item.atTime) return 1;
      return a.index - b.index;
    })
    .map(({ item }) => item);
}

export interface RoutineProgress {
  done: number;
  total: number;
}

export function progressFor(routine: Routine, checks: RoutineCheck[], day: Date): RoutineProgress {
  const date = toDateText(day);
  const ticked = new Set(checks.filter((c) => c.onDate === date).map((c) => c.routineItemId));
  return { done: routine.items.filter((i) => ticked.has(i.id)).length, total: routine.items.length };
}

/** "Every day", "Weekdays", "Weekends" or a list such as "Mon, Wed, Fri". */
export function describeDays(days: number[]): string {
  const set = [...new Set(days)].sort((a, b) => a - b);
  if (set.length === 7) return 'Every day';
  if (set.join() === '1,2,3,4,5') return 'Weekdays';
  if (set.join() === '0,6') return 'Weekends';
  if (set.length === 0) return 'No days chosen';
  return set.map((d) => WEEKDAYS[d]).join(', ');
}

export interface RoutineDraftItem {
  atTime: string;
  title: string;
  helperMemberId: string | null;
}

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function validateRoutine(name: string, days: number[], items: RoutineDraftItem[]): string | undefined {
  if (!name.trim()) return 'Give the routine a name, for example Morning.';
  if (days.length === 0) return 'Pick at least one day.';
  const filled = items.filter((i) => i.title.trim());
  if (filled.length === 0) return 'Add at least one step.';
  const badTime = filled.find((i) => i.atTime.trim() && !TIME.test(i.atTime.trim()));
  if (badTime) return `Use a 24-hour time for "${badTime.title.trim()}", for example 07:30.`;
  return undefined;
}

export function toRoutineInput(memberId: string, name: string, days: number[], items: RoutineDraftItem[]): RoutineInput {
  return {
    memberId,
    name: name.trim(),
    daysOfWeek: [...new Set(days)].sort((a, b) => a - b),
    items: items
      .filter((i) => i.title.trim())
      .map((i) => ({ atTime: i.atTime.trim() || null, title: i.title.trim(), helperMemberId: i.helperMemberId })),
  };
}
