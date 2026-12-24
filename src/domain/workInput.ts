/** What people type into the job and work entry forms. */
import { parseDate, toDateText } from './eventInput';
import { currencySymbol } from './moneySettings';
import type { RateRule } from './pay';
import type { Job, JobInput, PayCycle, PayType, JobKind, WorkEntry, WorkEntryInput, WorkEntryKind } from './work';

export interface JobDraft {
  name: string;
  kind: JobKind;
  payType: PayType;
  baseRate: string;
  payCycle: PayCycle;
  payCycleAnchor: string;
  colour: string;
  currency: string;
}

export type JobDraftErrors = Partial<Record<'name' | 'baseRate' | 'payCycleAnchor', string>>;

export function newJobDraft(colour: string, currency = 'AUD'): JobDraft {
  return { name: '', kind: 'employer', payType: 'hourly', baseRate: '', payCycle: 'weekly', payCycleAnchor: '', colour, currency };
}

export function validateJobDraft(draft: JobDraft): JobDraftErrors {
  const errors: JobDraftErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = 'Add a name for the job or client.';
  else if (name.length > 80) errors.name = 'Keep the name under 80 characters.';
  const rate = parseMoney(draft.baseRate);
  if (draft.baseRate.trim() && (rate === null || rate < 0)) errors.baseRate = 'Enter an amount, for example 29.50.';
  if (draft.payCycleAnchor.trim() && !parseDate(draft.payCycleAnchor)) {
    errors.payCycleAnchor = 'Use the format YYYY-MM-DD.';
  }
  return errors;
}

export function jobDraftToInput(draft: JobDraft): JobInput {
  return {
    name: draft.name.trim(),
    kind: draft.kind,
    payType: draft.payType,
    baseRate: parseMoney(draft.baseRate) ?? 0,
    currency: draft.currency,
    payCycle: draft.payCycle,
    payCycleAnchor: draft.payCycleAnchor.trim() || null,
    colour: draft.colour,
  };
}

export function jobToDraft(job: Job): JobDraft {
  return {
    name: job.name,
    kind: job.kind,
    payType: job.payType,
    baseRate: job.baseRate ? String(job.baseRate) : '',
    payCycle: job.payCycle,
    payCycleAnchor: job.payCycleAnchor ?? '',
    colour: job.colour,
    currency: job.currency,
  };
}

export interface WorkDraft {
  jobId: string;
  kind: WorkEntryKind;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: string;
  fixedAmount: string;
  done: boolean;
  notes: string;
}

export type WorkDraftErrors = Partial<Record<'jobId' | 'date' | 'startTime' | 'endTime' | 'breakMinutes' | 'fixedAmount', string>>;

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function newWorkDraft(day: Date, job: Job | undefined): WorkDraft {
  return {
    jobId: job?.id ?? '',
    kind: job?.kind === 'client' ? 'client_hours' : 'shift',
    date: toDateText(day),
    startTime: '09:00',
    endTime: '17:00',
    breakMinutes: '0',
    fixedAmount: job?.payType === 'fixed_per_job' && job.baseRate ? String(job.baseRate) : '',
    done: false,
    notes: '',
  };
}

export function validateWorkDraft(draft: WorkDraft): WorkDraftErrors {
  const errors: WorkDraftErrors = {};
  if (!draft.jobId) errors.jobId = 'Pick a job or client.';
  if (!parseDate(draft.date)) errors.date = 'Use the format YYYY-MM-DD.';
  if (!TIME.test(draft.startTime)) errors.startTime = 'Use a 24-hour time, for example 07:00.';
  if (!TIME.test(draft.endTime)) errors.endTime = 'Use a 24-hour time, for example 15:30.';
  const breakMinutes = Number(draft.breakMinutes || 0);
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 720) {
    errors.breakMinutes = 'Enter the break in whole minutes.';
  } else if (breakMinutes > 0 && !errors.date && !errors.startTime && !errors.endTime) {
    const { startsAt, endsAt } = workDraftToInput(draft);
    if (breakMinutes * 60_000 >= new Date(endsAt).getTime() - new Date(startsAt).getTime()) {
      errors.breakMinutes = 'The break needs to be shorter than the time worked.';
    }
  }
  if (draft.fixedAmount.trim()) {
    const amount = parseMoney(draft.fixedAmount);
    if (amount === null || amount < 0) errors.fixedAmount = 'Enter an amount, for example 320.';
  }
  return errors;
}

/** An end time earlier than the start means the shift ends the next day. */
export function workDraftToInput(draft: WorkDraft): WorkEntryInput {
  const day = parseDate(draft.date)!;
  const start = at(day, draft.startTime);
  let end = at(day, draft.endTime);
  if (end <= start) end = at(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1), draft.endTime);
  return {
    jobId: draft.jobId,
    kind: draft.kind,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    breakMinutes: Number(draft.breakMinutes || 0),
    fixedAmount: draft.fixedAmount.trim() ? parseMoney(draft.fixedAmount) : null,
    status: draft.done ? 'done' : 'planned',
    notes: draft.notes.trim() || null,
  };
}

export function workToDraft(entry: WorkEntry): WorkDraft {
  const start = new Date(entry.startsAt);
  const end = new Date(entry.endsAt);
  return {
    jobId: entry.jobId,
    kind: entry.kind,
    date: toDateText(start),
    startTime: hhmm(start),
    endTime: hhmm(end),
    breakMinutes: String(entry.breakMinutes),
    fixedAmount: entry.fixedAmount === null ? '' : String(entry.fixedAmount),
    done: entry.status === 'done',
    notes: entry.notes ?? '',
  };
}

export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/A\$|AUD|[$,\s]/gi, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function formatMoney(amount: number, currency = 'AUD'): string {
  return `${currencySymbol(currency)}${amount.toFixed(2).replace(/\.00$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

function at(day: Date, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

function hhmm(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Extra hourly rates as people type them: multipliers such as "1.5", or empty for none. */
export interface RatesDraft {
  saturday: string;
  sunday: string;
  publicHoliday: string;
  night: string;
  nightStart: string;
  nightEnd: string;
  overtime: string;
  overtimeAfter: string;
}

export type RatesDraftErrors = Partial<Record<keyof RatesDraft, string>>;

export const EMPTY_RATES: RatesDraft = {
  saturday: '',
  sunday: '',
  publicHoliday: '',
  night: '',
  nightStart: '22:00',
  nightEnd: '06:00',
  overtime: '',
  overtimeAfter: '8',
};

function parseMultiplier(text: string): number | null {
  const cleaned = text.replace(/[x×\s]/gi, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value > 0 && value <= 10 ? value : null;
}

export function validateRates(draft: RatesDraft): RatesDraftErrors {
  const errors: RatesDraftErrors = {};
  for (const key of ['saturday', 'sunday', 'publicHoliday', 'night', 'overtime'] as const) {
    if (draft[key].trim() && parseMultiplier(draft[key]) === null) errors[key] = 'Enter a multiplier, for example 1.5.';
  }
  if (draft.night.trim()) {
    if (!TIME.test(draft.nightStart)) errors.nightStart = 'Use a 24-hour time, for example 22:00.';
    if (!TIME.test(draft.nightEnd)) errors.nightEnd = 'Use a 24-hour time, for example 06:00.';
  }
  if (draft.overtime.trim()) {
    const after = Number(draft.overtimeAfter);
    if (!(after > 0 && after <= 24)) errors.overtimeAfter = 'Enter the hours in a day before overtime starts.';
  }
  return errors;
}

export function ratesToRules(draft: RatesDraft): RateRule[] {
  const rules: RateRule[] = [];
  const add = (kind: RateRule['kind'], text: string, extra: Partial<RateRule> = {}) => {
    const multiplier = parseMultiplier(text);
    if (multiplier !== null) rules.push({ kind, multiplier, fixedRate: null, ...extra });
  };
  add('saturday', draft.saturday);
  add('sunday', draft.sunday);
  add('public_holiday', draft.publicHoliday);
  add('night', draft.night, { nightStart: draft.nightStart, nightEnd: draft.nightEnd });
  add('overtime', draft.overtime, { overtimeAfterHours: Number(draft.overtimeAfter) });
  return rules;
}

export function rulesToRates(rules: RateRule[]): RatesDraft {
  const draft = { ...EMPTY_RATES };
  for (const rule of rules) {
    const value = rule.multiplier !== null ? String(rule.multiplier) : '';
    if (rule.kind === 'saturday' || rule.kind === 'weekend') draft.saturday = value;
    if (rule.kind === 'sunday' || rule.kind === 'weekend') draft.sunday = value;
    if (rule.kind === 'public_holiday') draft.publicHoliday = value;
    if (rule.kind === 'night') {
      draft.night = value;
      draft.nightStart = rule.nightStart?.slice(0, 5) ?? draft.nightStart;
      draft.nightEnd = rule.nightEnd?.slice(0, 5) ?? draft.nightEnd;
    }
    if (rule.kind === 'overtime') {
      draft.overtime = value;
      draft.overtimeAfter = String(rule.overtimeAfterHours ?? 8);
    }
  }
  return draft;
}
