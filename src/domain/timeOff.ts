/** Days off and holidays. Planned shifts on those days aren't worked, and the family sees who is off. */
import { parseDate, toDateText } from './eventInput';
import { addDays, startOfDay } from './recurrence';
import { formatDayInSentence, formatDayLabel, type TimelineItem } from './timeline';

export type TimeOffKind = 'day_off' | 'holiday';

/** What the family sees. */
export interface FamilyTimeOff {
  id: string;
  memberId: string;
  kind: TimeOffKind;
  title: string | null;
  startsOn: string; // YYYY-MM-DD
  endsOn: string; // the last day off
}

export interface TimeOff extends FamilyTimeOff {
  /** Paid leave, which only the person sees. */
  paid: boolean;
}

export type TimeOffInput = Omit<TimeOff, 'id' | 'memberId'>;

export const TIME_OFF_LABELS: Record<TimeOffKind, string> = { day_off: 'Day off', holiday: 'Holiday' };

const NEUTRAL = '#64748B';
const MAX_DAYS = 366;

/** All-day timeline items for the time off that falls in [from, to). */
export function timeOffToItems(list: FamilyTimeOff[], people: { id: string; name: string; colour: string }[], from: Date, to: Date): TimelineItem[] {
  const byId = new Map(people.map((p) => [p.id, p]));
  return list.flatMap((off) => {
    const start = parseDate(off.startsOn);
    const last = parseDate(off.endsOn);
    if (!start || !last || start >= to || last < startOfDay(from)) return [];
    const who = byId.get(off.memberId);
    const what = off.kind === 'holiday' ? 'on holiday' : 'off work';
    return [
      {
        key: `off:${off.id}`,
        kind: 'off' as const,
        title: `${who ? `${who.name} is ${what}` : `Someone is ${what}`}${off.title ? `: ${off.title}` : ''}`,
        start,
        end: addDays(last, 1),
        allDay: true,
        memberIds: [off.memberId],
        colour: who?.colour ?? NEUTRAL,
        timeOffId: off.id,
      },
    ];
  });
}

export function coversDay(off: Pick<FamilyTimeOff, 'startsOn' | 'endsOn'>, day: Date): boolean {
  const date = toDateText(day);
  return off.startsOn <= date && date <= off.endsOn;
}

/** "Mon 28 Dec", or "Mon 28 Dec to Fri 1 Jan (5 days)". */
export function describeTimeOffDates(off: Pick<FamilyTimeOff, 'startsOn' | 'endsOn'>, today: Date): string {
  const start = parseDate(off.startsOn)!;
  const end = parseDate(off.endsOn)!;
  if (off.startsOn === off.endsOn) return formatDayLabel(start, today);
  return `${formatDayLabel(start, today)} to ${formatDayInSentence(end, today)} (${daysBetween(start, end) + 1} days)`;
}

export interface TimeOffDraft {
  kind: TimeOffKind;
  title: string;
  startsOn: string;
  endsOn: string;
  /** Null until the person says, so an estimate never counts leave they aren't paid for. */
  paid: boolean | null;
}

export type TimeOffErrors = Partial<Record<'startsOn' | 'endsOn' | 'paid', string>>;

export function newTimeOffDraft(day: Date): TimeOffDraft {
  const date = toDateText(day);
  return { kind: 'day_off', title: '', startsOn: date, endsOn: date, paid: null };
}

export function timeOffToDraft(off: TimeOff): TimeOffDraft {
  return { kind: off.kind, title: off.title ?? '', startsOn: off.startsOn, endsOn: off.endsOn, paid: off.paid };
}

/** Moves the first day. The last day follows when it would come before it. */
export function moveFirstDay(draft: TimeOffDraft, startsOn: string): TimeOffDraft {
  return { ...draft, startsOn, endsOn: draft.endsOn < startsOn || draft.endsOn === draft.startsOn ? startsOn : draft.endsOn };
}

/** `asksPaid` is false for people who only work for themselves, as nobody pays their leave. */
export function validateTimeOff(draft: TimeOffDraft, asksPaid: boolean): TimeOffErrors {
  const errors: TimeOffErrors = {};
  const start = parseDate(draft.startsOn);
  const end = parseDate(draft.endsOn);
  if (!start) errors.startsOn = 'Pick a date.';
  if (!end) errors.endsOn = 'Pick a date.';
  else if (start && end < start) errors.endsOn = 'The last day needs to be on or after the first day.';
  else if (start && daysBetween(start, end) > MAX_DAYS) errors.endsOn = 'Keep it to a year at a time.';
  if (asksPaid && draft.paid === null) errors.paid = 'Pick one, so your income estimate is right.';
  return errors;
}

export function draftToTimeOff(draft: TimeOffDraft, asksPaid: boolean): TimeOffInput {
  return {
    kind: draft.kind,
    title: draft.title.trim() || null,
    startsOn: draft.startsOn,
    endsOn: draft.endsOn,
    paid: asksPaid && draft.paid === true,
  };
}

function daysBetween(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}
