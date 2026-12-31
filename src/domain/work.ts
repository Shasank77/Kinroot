/** Jobs, work entries, hours and pay periods. */
import { addDays, startOfDay } from './recurrence';

export type JobKind = 'employer' | 'client';
/** What kind of self-employed work a client job is, when it's one of these. */
export type WorkType = 'rideshare' | 'delivery' | 'freelance';
export type PayType = 'hourly' | 'day_rate' | 'fixed_per_job';
export type PayCycle = 'weekly' | 'fortnightly' | 'monthly';
export type WorkEntryKind = 'shift' | 'site_visit' | 'client_hours';

export interface Job {
  id: string;
  householdId: string;
  memberId: string;
  name: string;
  kind: JobKind;
  workType: WorkType | null;
  payType: PayType;
  baseRate: number;
  currency: string;
  payCycle: PayCycle;
  payCycleAnchor: string | null; // YYYY-MM-DD, a day a pay period starts
  colour: string;
}

export type JobInput = Omit<Job, 'id' | 'householdId' | 'memberId'>;

export interface WorkEntry {
  id: string;
  jobId: string;
  memberId: string;
  kind: WorkEntryKind;
  startsAt: string;
  endsAt: string;
  breakMinutes: number;
  fixedAmount: number | null;
  status: 'planned' | 'done';
  notes: string | null;
  /** The regular shift it came from. */
  regularShiftId?: string | null;
  /** The day (YYYY-MM-DD) the regular shift put it on. */
  regularOn?: string | null;
  /** Changed by hand, so it stays when the regular shift changes. */
  edited?: boolean;
  /** Not worked, because of time off or a public holiday. Paid leave still counts as pay. */
  off?: 'paid' | 'unpaid' | null;
  /** The time off it is off for; empty for a public holiday. */
  timeOffId?: string | null;
}

/** The rest is kept by the server. */
export type WorkEntryInput = Omit<WorkEntry, 'id' | 'memberId' | 'regularShiftId' | 'regularOn' | 'edited' | 'off' | 'timeOffId'>;

/** Leaves out shifts the person is off for. */
export function workedOnly(entries: WorkEntry[]): WorkEntry[] {
  return entries.filter((e) => !e.off);
}

export const PAY_TYPE_LABELS: Record<PayType, string> = {
  hourly: 'Hourly',
  day_rate: 'Day rate',
  fixed_per_job: 'Fixed price per job',
};

/** The kinds of job people choose from. All but the employer are self-employed work. */
export type JobChoice = 'employer' | 'client' | WorkType;

export const JOB_CHOICE_LABELS: Record<JobChoice, string> = {
  employer: 'Employer',
  rideshare: 'Rideshare',
  delivery: 'Delivery',
  freelance: 'Freelance',
  client: 'Client',
};

type JobKinds = Pick<Job, 'kind' | 'workType'>;

export function jobChoice(job: JobKinds): JobChoice {
  // Jobs saved on the device by an older version have no work type.
  return job.kind === 'employer' ? 'employer' : (job.workType ?? 'client');
}

export function jobKinds(choice: JobChoice): JobKinds {
  if (choice === 'employer' || choice === 'client') return { kind: choice, workType: null };
  return { kind: 'client', workType: choice };
}

/** Rideshare and delivery: paid through an app, for time spent driving or riding. */
export function isAppWork(job: JobKinds): boolean {
  const choice = jobChoice(job);
  return choice === 'rideshare' || choice === 'delivery';
}

/** App work with no set rate, so the person enters what they earned each time. */
export function earningsVary(job: JobKinds & Pick<Job, 'payType'>): boolean {
  return isAppWork(job) && job.payType === 'fixed_per_job';
}

export function payTypeLabel(job: JobKinds & Pick<Job, 'payType'>): string {
  return earningsVary(job) ? 'Different each time' : PAY_TYPE_LABELS[job.payType];
}

/** The kind of work an entry starts as. */
export function usualEntryKind(job: JobKinds | undefined): WorkEntryKind {
  return job?.kind === 'client' && !isAppWork(job) ? 'client_hours' : 'shift';
}

export const ENTRY_KIND_LABELS: Record<WorkEntryKind, string> = {
  shift: 'Shift',
  site_visit: 'Site visit',
  client_hours: 'Client hours',
};

/** Paid hours for an entry: its length minus the break, never below zero. */
export function entryHours(entry: Pick<WorkEntry, 'startsAt' | 'endsAt' | 'breakMinutes'>): number {
  const ms = new Date(entry.endsAt).getTime() - new Date(entry.startsAt).getTime();
  return Math.max(0, ms / 3_600_000 - entry.breakMinutes / 60);
}

/**
 * Something already logged at the same job for the same time, which would
 * count those hours and that pay twice. Jobs priced per job are left out,
 * because two can be done side by side.
 */
export function overlappingEntry(input: WorkEntryInput, job: Job | undefined, entries: WorkEntry[], ownId?: string): WorkEntry | undefined {
  if (job?.payType === 'fixed_per_job') return undefined;
  const start = new Date(input.startsAt);
  const end = new Date(input.endsAt);
  return entries.find(
    (e) => e.id !== ownId && !e.off && e.jobId === input.jobId && new Date(e.startsAt) < end && new Date(e.endsAt) > start,
  );
}

export interface PayPeriod {
  start: Date;
  end: Date; // exclusive
}

/**
 * The pay period that contains a day. Weekly and fortnightly periods count
 * from the anchor date (a Monday if none is set); monthly periods start on
 * the anchor's day of the month (the 1st if none is set).
 */
export function payPeriodFor(day: Date, cycle: PayCycle, anchorText: string | null): PayPeriod {
  const date = startOfDay(day);
  if (cycle === 'monthly') {
    const anchorDay = anchorText ? Math.min(Number(anchorText.slice(8, 10)), 28) : 1;
    let start = new Date(date.getFullYear(), date.getMonth(), anchorDay);
    if (start > date) start = new Date(date.getFullYear(), date.getMonth() - 1, anchorDay);
    return { start, end: new Date(start.getFullYear(), start.getMonth() + 1, anchorDay) };
  }
  const length = cycle === 'weekly' ? 7 : 14;
  const anchor = anchorText ? parseLocalDate(anchorText) : new Date(2024, 0, 1); // 1 Jan 2024 was a Monday
  const daysSince = Math.round((date.getTime() - anchor.getTime()) / 86_400_000);
  const offset = ((daysSince % length) + length) % length;
  const start = addDays(date, -offset);
  return { start, end: addDays(start, length) };
}

export interface HoursSummary {
  totalHours: number;
  entries: number;
  byJob: { jobId: string; hours: number; entries: number }[];
}

/** Hours per job for entries that start within [from, to). Days off have none. */
export function summariseHours(entries: WorkEntry[], from: Date, to: Date): HoursSummary {
  const byJob = new Map<string, { jobId: string; hours: number; entries: number }>();
  let totalHours = 0;
  let count = 0;
  for (const entry of workedOnly(entries)) {
    const start = new Date(entry.startsAt);
    if (start < from || start >= to) continue;
    const hours = entryHours(entry);
    totalHours += hours;
    count += 1;
    const row = byJob.get(entry.jobId) ?? { jobId: entry.jobId, hours: 0, entries: 0 };
    row.hours += hours;
    row.entries += 1;
    byJob.set(entry.jobId, row);
  }
  return { totalHours, entries: count, byJob: [...byJob.values()].sort((a, b) => b.hours - a.hours) };
}

/** Work counts once it's over, or once the person has ticked it as worked, and not from the moment it starts. */
export function isWorked(entry: Pick<WorkEntry, 'status' | 'endsAt'>, now: Date): boolean {
  return entry.status === 'done' || new Date(entry.endsAt) <= now;
}

/** Under way right now. */
export function isWorkOn(entry: Pick<WorkEntry, 'status' | 'startsAt' | 'endsAt' | 'off'>, now: Date): boolean {
  return !entry.off && !isWorked(entry, now) && new Date(entry.startsAt) <= now;
}

/** Hours for entries that start within [from, to), split into work that's done and work still to come. */
export function splitHours(entries: WorkEntry[], from: Date, to: Date, now: Date): { soFar: number; planned: number } {
  return {
    soFar: summariseHours(entries.filter((e) => isWorked(e, now)), from, to).totalHours,
    planned: summariseHours(entries.filter((e) => !isWorked(e, now)), from, to).totalHours,
  };
}

/** Entries that "copy last week" moves on. Regular shifts are there already, and days off were for that week. */
export function copyableEntries(entries: WorkEntry[]): WorkEntry[] {
  return workedOnly(entries).filter((e) => !e.regularShiftId);
}

/** Entries from one week moved to the next, for "copy last week". */
export function copyEntriesForward(entries: WorkEntry[], jobs: Job[], days = 7): WorkEntryInput[] {
  // Last week's earnings from app work say nothing about this week's.
  const varies = new Set(jobs.filter(earningsVary).map((j) => j.id));
  return copyableEntries(entries).map((e) => ({
    jobId: e.jobId,
    kind: e.kind,
    startsAt: shift(e.startsAt, days),
    endsAt: shift(e.endsAt, days),
    breakMinutes: e.breakMinutes,
    fixedAmount: varies.has(e.jobId) ? null : e.fixedAmount,
    status: 'planned',
    notes: e.notes,
  }));
}

/** "7.5 h", "45 min", "0 h". */
export function formatHours(hours: number): string {
  if (hours > 0 && hours < 1) return `${Math.round(hours * 60)} min`;
  return `${Number(hours.toFixed(2))} h`;
}

function shift(iso: string, days: number): string {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes()).toISOString();
}

function parseLocalDate(text: string): Date {
  const [y, m, d] = text.split('-').map(Number);
  return new Date(y, m - 1, d);
}
