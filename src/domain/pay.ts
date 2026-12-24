/**
 * Income estimates from logged work. These are estimates only: real pay
 * depends on the award or agreement, tax and other deductions.
 *
 * Hourly pay rules (Australian awards usually pay the single highest
 * penalty that applies, not several stacked):
 *   - Each minute is paid at the base rate times the highest multiplier
 *     that applies to it: public holiday, Saturday, Sunday, weekend or night.
 *   - Afternoon loading covers the whole of a weekday shift, judged by when
 *     the shift finishes. It competes with the other rates like any of them.
 *   - Overtime applies to hours past the daily limit, if its multiplier is higher.
 *   - A rule with a fixed rate pays that hourly rate instead of a multiplier.
 *   - Unpaid breaks reduce the paid time evenly across the entry.
 *   - Paid leave and paid public holidays off pay the base rate for the
 *     shift's usual hours, with no extra rates, and only from an employer.
 * Day-rate and fixed-price work pays the entry's amount, or the job's rate.
 */
import { toDateText } from './eventInput';
import { entryHours, type Job, type WorkEntry } from './work';

export type RateRuleKind = 'saturday' | 'sunday' | 'weekend' | 'afternoon' | 'night' | 'public_holiday' | 'overtime';

export interface RateRule {
  kind: RateRuleKind;
  multiplier: number | null;
  fixedRate: number | null;
  nightStart?: string | null; // HH:MM
  nightEnd?: string | null; // HH:MM, may be past midnight
  overtimeAfterHours?: number | null;
  shiftEndsAfter?: string | null; // HH:MM, for afternoon
  shiftEndsBy?: string | null; // HH:MM, may be midnight or later
}

/** Public holiday dates (YYYY-MM-DD) that apply to the household's state. */
export type HolidaySet = ReadonlySet<string>;

const MINUTE = 60_000;

function hourlyRateFor(rule: RateRule, base: number): number {
  return rule.fixedRate ?? base * (rule.multiplier ?? 1);
}

function minutesOfDay(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function inNight(minute: number, rule: RateRule): boolean {
  if (!rule.nightStart || !rule.nightEnd) return false;
  const start = minutesOfDay(rule.nightStart);
  const end = minutesOfDay(rule.nightEnd);
  return start <= end ? minute >= start && minute < end : minute >= start || minute < end;
}

/** Whether a shift earns the afternoon loading: it starts Monday to Friday and finishes inside the rule's times. */
function isAfternoonShift(start: Date, end: Date, rule: RateRule): boolean {
  if (!rule.shiftEndsAfter || !rule.shiftEndsBy) return false;
  const weekday = start.getDay();
  if (weekday === 0 || weekday === 6) return false;
  const after = minutesOfDay(rule.shiftEndsAfter);
  const by = minutesOfDay(rule.shiftEndsBy);
  // Clock minutes since the midnight before the shift started, so finishing at midnight is 24:00.
  const days = Math.round(
    (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86_400_000,
  );
  const finish = days * 24 * 60 + end.getHours() * 60 + end.getMinutes();
  return finish > after && finish <= (by > after ? by : by + 24 * 60);
}

/** The hourly rate for one moment of work, before any afternoon loading or overtime. */
export function rateAt(moment: Date, job: Job, rules: RateRule[], holidays: HolidaySet): number {
  let best = job.baseRate;
  const day = moment.getDay();
  const minute = moment.getHours() * 60 + moment.getMinutes();
  for (const rule of rules) {
    const applies =
      (rule.kind === 'public_holiday' && holidays.has(toDateText(moment))) ||
      (rule.kind === 'saturday' && day === 6) ||
      (rule.kind === 'sunday' && day === 0) ||
      (rule.kind === 'weekend' && (day === 0 || day === 6)) ||
      (rule.kind === 'night' && inNight(minute, rule));
    if (applies) best = Math.max(best, hourlyRateFor(rule, job.baseRate));
  }
  return best;
}

export interface EntryPay {
  entryId: string;
  jobId: string;
  amount: number;
  hours: number;
}

/**
 * Estimated pay for each entry. Overtime is counted per job per day, in
 * the order the entries happened.
 */
export function estimateEntries(entries: WorkEntry[], jobs: Job[], rulesByJob: Map<string, RateRule[]>, holidays: HolidaySet): EntryPay[] {
  const jobById = new Map(jobs.map((j) => [j.id, j]));
  const workedToday = new Map<string, number>(); // `${jobId}:${date}` -> paid hours so far
  const sorted = [...entries].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const result: EntryPay[] = [];

  for (const entry of sorted) {
    const job = jobById.get(entry.jobId);
    const hours = entryHours(entry);
    if (!job) {
      result.push({ entryId: entry.id, jobId: entry.jobId, amount: 0, hours });
      continue;
    }
    if (entry.off) {
      result.push({ entryId: entry.id, jobId: job.id, amount: isPaidLeave(entry, job) ? leavePay(entry, job) : 0, hours });
      continue;
    }
    if (job.payType !== 'hourly') {
      result.push({ entryId: entry.id, jobId: job.id, amount: entry.fixedAmount ?? job.baseRate, hours });
      continue;
    }

    const rules = rulesByJob.get(job.id) ?? [];
    const overtime = rules.find((r) => r.kind === 'overtime' && r.overtimeAfterHours != null);
    const limit = overtime?.overtimeAfterHours ?? Infinity;
    const overtimeRate = overtime ? hourlyRateFor(overtime, job.baseRate) : 0;
    const start = new Date(entry.startsAt).getTime();
    const end = new Date(entry.endsAt).getTime();
    const afternoon = rules.find((r) => r.kind === 'afternoon' && isAfternoonShift(new Date(start), new Date(end), r));
    const afternoonRate = afternoon ? hourlyRateFor(afternoon, job.baseRate) : 0;
    const totalMinutes = Math.max(0, (end - start) / MINUTE);
    const paidShare = totalMinutes > 0 ? (hours * 60) / totalMinutes : 0;
    const dayKey = `${job.id}:${toDateText(new Date(start))}`;
    let paidSoFar = workedToday.get(dayKey) ?? 0;
    let amount = 0;

    for (let t = start; t < end; t += MINUTE) {
      const moment = new Date(t);
      const rate = Math.max(afternoonRate, rateAt(moment, job, rules, holidays));
      const paidHours = (Math.min(MINUTE, end - t) / 3_600_000) * paidShare;
      // With an unpaid break the limit can fall inside a minute, so split that minute.
      const beforeLimit = Math.min(paidHours, Math.max(0, limit - paidSoFar));
      amount += rate * beforeLimit + Math.max(rate, overtimeRate) * (paidHours - beforeLimit);
      paidSoFar += paidHours;
    }
    workedToday.set(dayKey, paidSoFar);
    result.push({ entryId: entry.id, jobId: job.id, amount: round(amount), hours });
  }
  return result;
}

/** Paid time off covers every job, but only an employer pays for it, and not by the job. */
export function isPaidLeave(entry: WorkEntry, job: Job): boolean {
  return entry.off === 'paid' && job.kind === 'employer' && job.payType !== 'fixed_per_job';
}

function leavePay(entry: WorkEntry, job: Job): number {
  return job.payType === 'hourly' ? round(job.baseRate * entryHours(entry)) : (entry.fixedAmount ?? job.baseRate);
}

export interface IncomeTotals {
  total: number;
  byJob: Map<string, number>;
}

export function totalIncome(pays: EntryPay[], entries: WorkEntry[], from: Date, to: Date): IncomeTotals {
  const startById = new Map(entries.map((e) => [e.id, new Date(e.startsAt)]));
  const byJob = new Map<string, number>();
  let total = 0;
  for (const pay of pays) {
    const start = startById.get(pay.entryId);
    if (!start || start < from || start >= to) continue;
    total += pay.amount;
    byJob.set(pay.jobId, (byJob.get(pay.jobId) ?? 0) + pay.amount);
  }
  return { total: round(total), byJob };
}

/** One job's pay in a pay period, split into work that's over and work still to come. Together they are the period's total on Work. */
export function periodIncome(pays: EntryPay[], entries: WorkEntry[], period: { start: Date; end: Date }, now: Date): { soFar: number; planned: number } {
  // A shift counts once it's over, not from the moment it starts.
  const finished = entries.filter((e) => new Date(e.endsAt) <= now);
  const soFar = totalIncome(pays, finished, period.start, period.end).total;
  return { soFar, planned: round(totalIncome(pays, entries, period.start, period.end).total - soFar) };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
