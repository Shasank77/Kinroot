/** What a regular shift would leave on the calendar once saved, worked out the way the database does it. */
import { toDateText } from './eventInput';
import { addDays, startOfDay } from './recurrence';
import { regularDays, regularEntry, type RegularShiftInput } from './regularShifts';
import type { RosterShift } from './rosters';
import type { WorkEntry } from './work';

interface PreviewFacts {
  input: RegularShiftInput;
  memberId: string;
  /** The saved one being changed, and the days the person deleted from it. */
  shiftId?: string;
  skipped: string[];
  /** Its first day as saved now. Moving that earlier fills in the days before today too. */
  savedStartsOn?: string;
  /** The person's work as it is now. */
  own: WorkEntry[];
  from: Date;
  days: number;
  now: Date;
  /** Whether a new shift on a day would be off, for time off or a public holiday. */
  offOn(day: Date): WorkEntry['off'];
}

/**
 * Shifts from `from` for `days` days, and a night shift that ends on the first morning. Ones the person changed by hand or has
 * started stay as they are, deleted ones don't come back, and work already
 * logged for the same job and time takes the place of a new shift.
 */
export function shiftsAfterSaving({ input, memberId, shiftId, skipped, savedStartsOn, own, from, days, now, offOn }: PreviewFacts): WorkEntry[] {
  const first = startOfDay(from);
  const inView = (w: WorkEntry) => new Date(w.endsAt) > first;
  const staying = own.filter((w) => {
    if (!shiftId || w.regularShiftId !== shiftId) return true;
    const coming = w.status === 'planned' && new Date(w.startsAt) > now;
    return !coming || (!!w.edited && !(input.endsOn && w.regularOn && w.regularOn > input.endsOn));
  });
  const taken = new Set([...skipped, ...staying.flatMap((w) => (w.regularShiftId === shiftId && w.regularOn ? [w.regularOn] : []))]);
  const kept = new Set(staying.filter((w) => shiftId && w.regularShiftId === shiftId && inView(w)));
  const added: WorkEntry[] = [];
  // Last night's shift is added too, for a new roster that has already begun or one that now begins earlier.
  const fillsPast = !shiftId || (!!savedStartsOn && input.startsOn < savedStartsOn);
  for (const day of regularDays(input, fillsPast ? addDays(first, -1) : first, addDays(first, days - 1))) {
    const date = toDateText(day);
    if (taken.has(date)) continue;
    const entry = regularEntry(input, day);
    const [start, end] = [new Date(entry.startsAt), new Date(entry.endsAt)];
    if (end <= first) continue;
    const logged = staying.filter((w) => w.jobId === input.jobId && new Date(w.startsAt) < end && new Date(w.endsAt) > start);
    if (logged.length > 0) {
      for (const w of logged) if (inView(w)) kept.add(w);
      continue;
    }
    added.push({ ...entry, id: `new:${date}`, memberId, off: offOn(day) });
  }
  return [...kept, ...added].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
}

/** What to call a shift by when it starts, for one that isn't on the pattern. */
export function shiftKindAt(start: Date): RosterShift {
  const hour = start.getHours();
  if (hour >= 4 && hour < 12) return 'D';
  return hour >= 12 && hour < 18 ? 'A' : 'N';
}
