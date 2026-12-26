/** Days that people who work are off at the same time, from the shifts in Kinroot. */
import { addDays, startOfDay } from './recurrence';
import { formatDay } from './timeline';

interface WorkTime {
  memberId: string;
  startsAt: string;
  endsAt: string;
}

/** How far ahead to load work times, so a long break isn't taken for the end of someone's shifts. */
export const LOOK_AHEAD_DAYS = 56;

/** Someone with no shifts this far ahead hasn't added their roster, so their days off aren't known. */
const KNOWN_DAYS = 7;

export interface SharedDaysOff {
  /** Whose shifts are known. */
  memberIds: string[];
  /** Days without any work for all of them. The morning after a night shift isn't a day off. */
  days: Date[];
}

/**
 * Shared days off in `days` days from `from`. It stops at the last shift known
 * for each person, because nobody can tell yet whether they work after it.
 */
export function sharedDaysOff(work: WorkTime[], from: Date, days: number): SharedDaysOff {
  const first = startOfDay(from);
  const byMember = new Map<string, { busy: Set<number>; last: Date }>();
  for (const w of work) {
    const start = startOfDay(new Date(w.startsAt));
    const end = new Date(w.endsAt);
    const person = byMember.get(w.memberId) ?? { busy: new Set<number>(), last: start };
    for (let day = start; day < end; day = addDays(day, 1)) person.busy.add(day.getTime());
    if (start > person.last) person.last = start;
    byMember.set(w.memberId, person);
  }
  const known = [...byMember].filter(([, p]) => p.last >= addDays(first, KNOWN_DAYS));
  const shared: Date[] = [];
  for (let i = 0; known.length > 0 && i < days; i++) {
    const day = addDays(first, i);
    if (known.every(([, p]) => day <= p.last && !p.busy.has(day.getTime()))) shared.push(day);
  }
  return { memberIds: known.map(([id]) => id), days: shared };
}

/** Days next to each other as one line: "Thu 31 Dec to Sat 2 Jan". */
export function dayRanges(days: Date[]): string[] {
  const ranges: { from: Date; to: Date }[] = [];
  for (const day of days) {
    const last = ranges[ranges.length - 1];
    if (last && addDays(last.to, 1).getTime() === day.getTime()) last.to = day;
    else ranges.push({ from: day, to: day });
  }
  return ranges.map(({ from, to }) => (from === to ? formatDay(from) : `${formatDay(from)} to ${formatDay(to)}`));
}

/** "You and Priya are both off", "Sam, Priya and Leo are all off", "Priya is off". */
export function whoIsOff(names: string[]): string {
  if (names.length === 1) return `${names[0]} ${names[0] === 'You' ? 'are' : 'is'} off`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} are ${names.length === 2 ? 'both' : 'all'} off`;
}
