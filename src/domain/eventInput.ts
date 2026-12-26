/** What people type into the event form, and how it becomes a calendar event. */
import { addDays, formatRule, parseRule, startOfDay, type Frequency } from './recurrence';
import { allDayStart, eventStart, type CalendarEvent, type EventType } from './timeline';

export type RepeatChoice = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface EventDraft {
  title: string;
  place: string;
  type: EventType;
  date: string; // YYYY-MM-DD, local
  allDay: boolean;
  startTime: string; // HH:MM, 24-hour
  endTime: string; // HH:MM or empty
  repeat: RepeatChoice;
  memberIds: string[];
  /** As typed, so one may be empty. */
  steps: string[];
  remindDaysBefore: number;
}

export type EventDraftErrors = Partial<Record<'title' | 'date' | 'startTime' | 'endTime', string>>;

export type EventInput = Omit<CalendarEvent, 'id' | 'householdId' | 'updatedAt'>;

/** What each part of the form is called when someone else changed it. */
export const EVENT_PARTS: Record<keyof EventDraft, string> = {
  title: 'title',
  place: 'place',
  type: 'kind',
  date: 'date',
  allDay: 'time',
  startTime: 'time',
  endTime: 'time',
  repeat: 'repeat',
  memberIds: 'people',
  steps: 'steps',
  remindDaysBefore: 'highlight',
};

/** Limits for steps inside a plan. The database has the same ones. */
export const MAX_STEPS = 20;
export const MAX_STEP_LENGTH = 80;

/** Steps as they are saved: without spaces around them, empty ones or repeats. */
export function cleanSteps(steps: string[]): string[] {
  const seen = new Set<string>();
  return steps
    .map((step) => step.trim())
    .filter((step) => {
      const key = step.toLowerCase();
      if (!step || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function newEventDraft(day: Date, type: EventType = 'event', now: Date = new Date()): EventDraft {
  const start = nextStart(day, 9, now);
  const startTime = toTimeText(start);
  return {
    title: '',
    place: '',
    type,
    // A birthday has no time, so it stays on the day that was picked.
    date: toDateText(type === 'birthday' ? day : start),
    allDay: type === 'birthday',
    startTime,
    endTime: moveEnd('09:00', startTime, '10:00'),
    repeat: type === 'birthday' ? 'yearly' : 'none',
    memberIds: [],
    steps: [],
    remindDaysBefore: type === 'birthday' ? 7 : 0,
  };
}

/**
 * When a new plan starts unless the person says otherwise: the usual hour, or
 * the next full hour when that has gone by today. Late at night that is
 * tomorrow at the usual hour.
 */
export function nextStart(day: Date, usualHour: number, now: Date): Date {
  const usual = new Date(day.getFullYear(), day.getMonth(), day.getDate(), usualHour);
  if (toDateText(day) !== toDateText(now) || usual > now) return usual;
  return now.getHours() < 23
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1)
    : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, usualHour);
}

type KindSettings = Pick<EventDraft, 'allDay' | 'repeat' | 'remindDaysBefore'>;
const BIRTHDAY: KindSettings = { allDay: true, repeat: 'yearly', remindDaysBefore: 7 };
const NOT_BIRTHDAY: KindSettings = { allDay: false, repeat: 'none', remindDaysBefore: 0 };

/**
 * Changes the kind of event. A birthday is all day and comes every year;
 * changing back undoes that, to `before` if known, but keeps anything the
 * person set themselves.
 */
export function withType(draft: EventDraft, type: EventType, before: KindSettings = NOT_BIRTHDAY): EventDraft {
  if (type === draft.type) return draft;
  if (type === 'birthday') return { ...draft, type, ...BIRTHDAY };
  if (draft.type !== 'birthday') return { ...draft, type };
  return {
    ...draft,
    type,
    allDay: draft.allDay === BIRTHDAY.allDay ? before.allDay : draft.allDay,
    repeat: draft.repeat === BIRTHDAY.repeat ? before.repeat : draft.repeat,
    remindDaysBefore: draft.remindDaysBefore === BIRTHDAY.remindDaysBefore ? before.remindDaysBefore : draft.remindDaysBefore,
  };
}

export function validateEventDraft(draft: EventDraft): EventDraftErrors {
  const errors: EventDraftErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'Add a title.';
  else if (title.length > 120) errors.title = 'Keep the title under 120 characters.';
  if (!parseDate(draft.date)) errors.date = 'Pick a date.';
  if (!draft.allDay) {
    if (!TIME.test(draft.startTime)) errors.startTime = 'Pick a time.';
    if (draft.endTime && !TIME.test(draft.endTime)) errors.endTime = 'Pick a time.';
    else if (draft.endTime && TIME.test(draft.startTime) && !endFits(draft.startTime, draft.endTime)) {
      errors.endTime = END_TIME_ERROR;
    }
  }
  return errors;
}

/** When a plan being typed in starts and ends, or null while its date or times are wrong. */
export function draftTime({ date, startTime, endTime }: Pick<EventDraft, 'date' | 'startTime' | 'endTime'>): { start: Date; end: Date | null } | null {
  const day = parseDate(date);
  if (!day || !TIME.test(startTime) || (endTime && !(TIME.test(endTime) && endFits(startTime, endTime)))) return null;
  return { start: atTime(day, startTime), end: endTime ? endAt(day, startTime, endTime) : null };
}

/** Turns a valid draft into the stored event, in the phone's time zone. */
export function draftToEvent(draft: EventDraft): EventInput {
  const day = parseDate(draft.date)!;
  const startsAt = draft.allDay ? allDayStart(day) : atTime(day, draft.startTime).toISOString();
  const end = draft.allDay || !draft.endTime ? null : endAt(day, draft.startTime, draft.endTime);
  return {
    title: draft.title.trim(),
    place: draft.place.trim() || null,
    type: draft.type,
    startsAt,
    endsAt: end ? end.toISOString() : null,
    allDay: draft.allDay,
    repeatRule: repeatToRule(draft.repeat, day),
    memberIds: draft.memberIds,
    steps: cleanSteps(draft.steps),
    remindDaysBefore: draft.remindDaysBefore,
  };
}

export function eventToDraft(event: CalendarEvent): EventDraft {
  const start = eventStart(event);
  const end = event.endsAt ? new Date(event.endsAt) : null;
  return {
    title: event.title,
    place: event.place ?? '',
    type: event.type,
    date: toDateText(start),
    allDay: event.allDay,
    // An all-day event has no times, so switching that off starts from the usual ones.
    startTime: event.allDay ? '09:00' : toTimeText(start),
    endTime: event.allDay ? '10:00' : end ? toTimeText(end) : '',
    repeat: ruleToRepeat(event.repeatRule),
    memberIds: event.memberIds,
    steps: event.steps ?? [],
    remindDaysBefore: event.remindDaysBefore,
  };
}

/** The same weekday a week on, or today when that has gone by. For a copy of something. */
export function weekLater(start: Date, today: Date): string {
  const next = addDays(startOfDay(start), 7);
  return toDateText(next < startOfDay(today) ? today : next);
}

/** A copy of an event a week later, or today when that has gone by. */
export function copyEvent(event: CalendarEvent, today: Date): EventDraft {
  return { ...eventToDraft(event), date: weekLater(eventStart(event), today) };
}

export function repeatToRule(repeat: RepeatChoice, day: Date): string | null {
  if (repeat === 'none') return null;
  const freq = repeat.toUpperCase() as Frequency;
  return formatRule({ freq, interval: 1, byDay: freq === 'WEEKLY' ? [day.getDay()] : undefined });
}

export function ruleToRepeat(rule: string | null): RepeatChoice {
  const parsed = parseRule(rule);
  return parsed ? (parsed.freq.toLowerCase() as RepeatChoice) : 'none';
}

export function parseDate(text: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  // A mistyped year such as 0226 isn't a date anyone means. The database has the same limits.
  if (y < 1900 || y > 2199) return null;
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

export function toDateText(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toTimeText(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The longest plan that can run past midnight. Longer is more likely a slip, such as 16:30 to 16:00. */
const MAX_OVERNIGHT_MINUTES = 16 * 60;

export const END_TIME_ERROR = 'The end time needs to be after the start, or up to 16 hours later if it runs past midnight.';

/** An end time earlier than the start means the next day. */
export function endFits(startTime: string, endTime: string): boolean {
  const length = minutes(endTime) - minutes(startTime);
  return length > 0 || (length < 0 && length + 24 * 60 <= MAX_OVERNIGHT_MINUTES);
}

export function endsNextDay(startTime: string, endTime: string): boolean {
  return TIME.test(startTime) && TIME.test(endTime) && minutes(endTime) < minutes(startTime);
}

/** The new end time when the start moves, so the plan stays as long as it was. */
export function moveEnd(oldStart: string, newStart: string, endTime: string): string {
  if (![oldStart, newStart, endTime].every((time) => TIME.test(time))) return endTime;
  const day = 24 * 60;
  const end = (minutes(endTime) + minutes(newStart) - minutes(oldStart) + day) % day;
  return `${pad(Math.floor(end / 60))}:${pad(end % 60)}`;
}

/** When a plan that starts on this day ends. */
export function endAt(day: Date, startTime: string, endTime: string): Date {
  const nextDay = minutes(endTime) <= minutes(startTime);
  return atTime(nextDay ? new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1) : day, endTime);
}

function atTime(day: Date, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

function minutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
