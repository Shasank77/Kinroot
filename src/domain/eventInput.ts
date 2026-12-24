/** What people type into the event form, and how it becomes a calendar event. */
import { formatRule, parseRule, type Frequency } from './recurrence';
import { allDayStart, eventStart, type CalendarEvent, type EventType } from './timeline';

export type RepeatChoice = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface EventDraft {
  title: string;
  type: EventType;
  date: string; // YYYY-MM-DD, local
  allDay: boolean;
  startTime: string; // HH:MM, 24-hour
  endTime: string; // HH:MM or empty
  repeat: RepeatChoice;
  memberIds: string[];
  remindDaysBefore: number;
}

export type EventDraftErrors = Partial<Record<'title' | 'date' | 'startTime' | 'endTime', string>>;

export type EventInput = Omit<CalendarEvent, 'id' | 'householdId'>;

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function newEventDraft(day: Date, type: EventType = 'event'): EventDraft {
  return {
    title: '',
    type,
    date: toDateText(day),
    allDay: type === 'birthday',
    startTime: '09:00',
    endTime: '10:00',
    repeat: type === 'birthday' ? 'yearly' : 'none',
    memberIds: [],
    remindDaysBefore: type === 'birthday' ? 7 : 0,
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

/** Turns a valid draft into the stored event, in the phone's time zone. */
export function draftToEvent(draft: EventDraft): EventInput {
  const day = parseDate(draft.date)!;
  const startsAt = draft.allDay ? allDayStart(day) : atTime(day, draft.startTime).toISOString();
  const end = draft.allDay || !draft.endTime ? null : endAt(day, draft.startTime, draft.endTime);
  return {
    title: draft.title.trim(),
    type: draft.type,
    startsAt,
    endsAt: end ? end.toISOString() : null,
    allDay: draft.allDay,
    repeatRule: repeatToRule(draft.repeat, day),
    memberIds: draft.memberIds,
    remindDaysBefore: draft.remindDaysBefore,
  };
}

export function eventToDraft(event: CalendarEvent): EventDraft {
  const start = eventStart(event);
  const end = event.endsAt ? new Date(event.endsAt) : null;
  return {
    title: event.title,
    type: event.type,
    date: toDateText(start),
    allDay: event.allDay,
    startTime: toTimeText(start),
    endTime: end && !event.allDay ? toTimeText(end) : '',
    repeat: ruleToRepeat(event.repeatRule),
    memberIds: event.memberIds,
    remindDaysBefore: event.remindDaysBefore,
  };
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
