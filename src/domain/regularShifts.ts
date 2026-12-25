/**
 * Shifts that are the same every week. The person sets them once, and ordinary
 * work entries are made from them for the coming year: by the database
 * (fill_regular_shift), or by regularEntries below in sample mode.
 */
import { parseDate, toDateText } from './eventInput';
import { describeDays } from './family';
import { addDays, startOfDay } from './recurrence';
import { formatTime, parseTime } from './time';
import { formatDayInSentence } from './timeline';
import { usualEntryKind, type Job, type WorkEntryInput, type WorkEntryKind } from './work';

/** What happens to a regular shift on a public holiday. The last two are days off. */
export type PublicHolidayChoice = 'work' | 'paid' | 'unpaid';

export interface RegularShift {
  id: string;
  jobId: string;
  memberId: string;
  kind: WorkEntryKind;
  daysOfWeek: number[]; // 0 = Sunday
  /** Every how many weeks, 1 to 4, counted from the week of startsOn. */
  everyWeeks: number;
  startsOn: string; // YYYY-MM-DD
  endsOn: string | null;
  startTime: string; // HH:MM
  endTime: string; // HH:MM, at or before the start means the next day
  breakMinutes: number;
  publicHolidays: PublicHolidayChoice;
}

export type RegularShiftInput = Omit<RegularShift, 'id' | 'memberId'>;

/** How far ahead shifts are made. */
export const FILL_DAYS = 364;

/** Days from `from` to `to`, both included, that a regular shift is on. */
export function regularDays(shift: RegularShiftInput, from: Date, to: Date): Date[] {
  const starts = parseDate(shift.startsOn);
  if (!starts) return [];
  const ends = shift.endsOn ? parseDate(shift.endsOn) : null;
  const firstMonday = mondayOf(starts);
  const days: Date[] = [];
  for (let day = startOfDay(from < starts ? starts : from); day <= to && (!ends || day <= ends); day = addDays(day, 1)) {
    if (!shift.daysOfWeek.includes(day.getDay())) continue;
    // Rounded, because a week is an hour longer or shorter when daylight saving changes.
    const week = Math.round((mondayOf(day).getTime() - firstMonday.getTime()) / (7 * 86_400_000));
    if (week % shift.everyWeeks === 0) days.push(day);
  }
  return days;
}

/** The work entry a regular shift makes on a day. */
export function regularEntry(shift: RegularShiftInput, day: Date): WorkEntryInput {
  const start = atTime(day, shift.startTime);
  let end = atTime(day, shift.endTime);
  if (end <= start) end = atTime(addDays(day, 1), shift.endTime);
  return {
    jobId: shift.jobId,
    kind: shift.kind,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    breakMinutes: shift.breakMinutes,
    fixedAmount: null,
    status: 'planned',
    notes: null,
  };
}

/** "Weekdays, 9:00 am to 5:00 pm". */
export function describeRegularShift(shift: Pick<RegularShift, 'daysOfWeek' | 'startTime' | 'endTime'>): string {
  return `${describeDays(shift.daysOfWeek)}, ${formatTime(shift.startTime)} to ${formatTime(shift.endTime)}`;
}

/** What else to know about it, such as "Every 2 weeks · until Fri 26 Mar", or null. */
export function regularShiftNotes(shift: RegularShift, today: Date): string | null {
  const starts = parseDate(shift.startsOn);
  const ends = shift.endsOn ? parseDate(shift.endsOn) : null;
  const notes = [
    shift.everyWeeks > 1 ? `Every ${shift.everyWeeks} weeks` : null,
    starts && starts > today ? `from ${formatDayInSentence(starts, today)}` : null,
    ends ? (ends < today ? 'finished' : `until ${formatDayInSentence(ends, today)}`) : null,
  ].filter(Boolean);
  const text = notes.join(' · ');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
}

export interface RegularShiftDraft {
  jobId: string;
  days: number[];
  everyWeeks: string;
  startsOn: string;
  endsOn: string;
  startTime: string;
  endTime: string;
  breakMinutes: string;
  publicHolidays: PublicHolidayChoice;
}

export type RegularShiftErrors = Partial<Record<'jobId' | 'days' | 'startsOn' | 'endsOn' | 'startTime' | 'endTime' | 'breakMinutes', string>>;

export function newRegularShiftDraft(today: Date, job: Job | undefined): RegularShiftDraft {
  return {
    jobId: job?.id ?? '',
    days: [],
    everyWeeks: '1',
    startsOn: toDateText(today),
    endsOn: '',
    startTime: '09:00',
    endTime: '17:00',
    breakMinutes: '0',
    publicHolidays: 'work',
  };
}

export function regularShiftToDraft(shift: RegularShift): RegularShiftDraft {
  return {
    jobId: shift.jobId,
    days: shift.daysOfWeek,
    everyWeeks: String(shift.everyWeeks),
    startsOn: shift.startsOn,
    endsOn: shift.endsOn ?? '',
    startTime: shift.startTime,
    endTime: shift.endTime,
    breakMinutes: String(shift.breakMinutes),
    publicHolidays: shift.publicHolidays,
  };
}

export function validateRegularShift(draft: RegularShiftDraft): RegularShiftErrors {
  const errors: RegularShiftErrors = {};
  if (!draft.jobId) errors.jobId = 'Pick a job or client.';
  if (draft.days.length === 0) errors.days = 'Pick at least one day.';
  const starts = parseDate(draft.startsOn);
  if (!starts) errors.startsOn = 'Pick a date.';
  if (draft.endsOn) {
    const ends = parseDate(draft.endsOn);
    if (!ends) errors.endsOn = 'Pick a date.';
    else if (starts && ends < starts) errors.endsOn = 'The last day needs to be on or after the first day.';
  }
  const start = parseTime(draft.startTime);
  const end = parseTime(draft.endTime);
  if (!start) errors.startTime = 'Pick a time.';
  if (!end) errors.endTime = 'Pick a time.';
  const breakMinutes = Number(draft.breakMinutes || 0);
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 720) {
    errors.breakMinutes = 'Enter the break in whole minutes.';
  } else if (start && end && breakMinutes >= shiftMinutes(start, end)) {
    errors.breakMinutes = 'The break needs to be shorter than the shift.';
  }
  return errors;
}

export function draftToRegularShift(draft: RegularShiftDraft, job: Job | undefined): RegularShiftInput {
  return {
    jobId: draft.jobId,
    kind: usualEntryKind(job),
    daysOfWeek: [...new Set(draft.days)].sort((a, b) => a - b),
    everyWeeks: Number(draft.everyWeeks),
    startsOn: draft.startsOn,
    endsOn: draft.endsOn || null,
    startTime: parseTime(draft.startTime)!,
    endTime: parseTime(draft.endTime)!,
    breakMinutes: Number(draft.breakMinutes || 0),
    // Clients don't pay for days off.
    publicHolidays: job?.kind !== 'employer' && draft.publicHolidays === 'paid' ? 'unpaid' : draft.publicHolidays,
  };
}

function shiftMinutes(start: string, end: string): number {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const length = minutes(end) - minutes(start);
  return length > 0 ? length : length + 1440;
}

function mondayOf(day: Date): Date {
  const start = startOfDay(day);
  return addDays(start, -((start.getDay() + 6) % 7));
}

function atTime(day: Date, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}
