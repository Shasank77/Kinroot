/**
 * Repeating events. Kinroot stores repeats as a small subset of the
 * iCalendar RRULE format, so Google and Apple calendars can read them:
 *   FREQ=DAILY|WEEKLY|MONTHLY|YEARLY, INTERVAL=n, BYDAY=MO,TU..., UNTIL=YYYYMMDD, COUNT=n
 * Dates are worked out in the phone's local time, so a weekly event stays
 * on the same weekday and clock time across daylight saving changes.
 */

export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface RepeatRule {
  freq: Frequency;
  interval: number;
  byDay?: number[]; // 0 = Sunday
  until?: Date; // inclusive, end of that local day
  count?: number;
}

/** Longest gap between repeats. Anything above it isn't a rule Kinroot wrote. */
const MAX_INTERVAL = 999;

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function parseRule(text: string | null | undefined): RepeatRule | null {
  if (!text) return null;
  const parts = Object.fromEntries(
    text
      .replace(/^RRULE:/i, '')
      .split(';')
      .map((p) => p.split('=') as [string, string])
      .filter(([k, v]) => k && v)
      .map(([k, v]) => [k.toUpperCase(), v.toUpperCase()]),
  );
  const freq = parts.FREQ as Frequency;
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null;
  const interval = Math.floor(Number(parts.INTERVAL));
  const rule: RepeatRule = { freq, interval: interval >= 1 && interval <= MAX_INTERVAL ? interval : 1 };
  if (parts.BYDAY) {
    const days = parts.BYDAY.split(',').map((d: string) => DAY_CODES.indexOf(d.slice(-2))).filter((d: number) => d >= 0);
    if (days.length) rule.byDay = [...new Set<number>(days)].sort((a, b) => a - b);
  }
  if (parts.UNTIL && /^\d{8}/.test(parts.UNTIL)) {
    const u = parts.UNTIL;
    rule.until = new Date(Number(u.slice(0, 4)), Number(u.slice(4, 6)) - 1, Number(u.slice(6, 8)), 23, 59, 59, 999);
  }
  if (parts.COUNT && Number(parts.COUNT) > 0) rule.count = Number(parts.COUNT);
  return rule;
}

export function formatRule(rule: RepeatRule): string {
  const parts = [`FREQ=${rule.freq}`];
  if (rule.interval > 1) parts.push(`INTERVAL=${rule.interval}`);
  if (rule.byDay?.length) parts.push(`BYDAY=${rule.byDay.map((d) => DAY_CODES[d]).join(',')}`);
  if (rule.until) {
    const u = rule.until;
    parts.push(`UNTIL=${u.getFullYear()}${pad(u.getMonth() + 1)}${pad(u.getDate())}`);
  }
  if (rule.count) parts.push(`COUNT=${rule.count}`);
  return parts.join(';');
}

/** Plain words for a rule, such as "Every week on Tue, Thu". */
export function describeRule(rule: RepeatRule | null): string {
  if (!rule) return 'Does not repeat';
  const unit = { DAILY: 'day', WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' }[rule.freq];
  const every = rule.interval === 1 ? `Every ${unit}` : `Every ${rule.interval} ${unit}s`;
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return rule.byDay?.length && rule.freq === 'WEEKLY' ? `${every} on ${rule.byDay.map((d) => names[d]).join(', ')}` : every;
}

const MAX_OCCURRENCES = 1000;

/**
 * Start times of an event that fall within [from, to). Without a rule the
 * event happens once. An occurrence counts if it overlaps the window.
 */
export function occurrences(start: Date, durationMs: number, rule: RepeatRule | null, from: Date, to: Date): Date[] {
  // An unreadable date would never reach the end of the window.
  if (Number.isNaN(start.getTime()) || Number.isNaN(durationMs)) return [];
  const overlaps = (s: Date) => s.getTime() < to.getTime() && s.getTime() + Math.max(durationMs, 1) > from.getTime();
  if (!rule) return overlaps(start) ? [start] : [];

  const result: Date[] = [];
  let produced = 0;
  const done = (candidate: Date) =>
    candidate.getTime() >= to.getTime() ||
    (rule.until !== undefined && candidate.getTime() > rule.until.getTime()) ||
    (rule.count !== undefined && produced >= rule.count) ||
    produced >= MAX_OCCURRENCES * 10;

  const take = (candidate: Date) => {
    produced += 1;
    if (overlaps(candidate) && result.length < MAX_OCCURRENCES) result.push(candidate);
  };

  if (rule.freq === 'WEEKLY' && rule.byDay?.length) {
    // Walk week by week from the week the event starts in.
    const weekStart = addDays(startOfDay(start), -start.getDay());
    for (let week = 0; ; week += rule.interval) {
      let finished = false;
      for (const day of rule.byDay) {
        const candidate = withTime(addDays(weekStart, week * 7 + day), start);
        if (candidate.getTime() < start.getTime()) continue;
        if (done(candidate)) {
          finished = true;
          break;
        }
        take(candidate);
      }
      if (finished) break;
    }
    return result;
  }

  for (let i = 0; ; i += 1) {
    const candidate = step(start, rule.freq, i * rule.interval);
    if (!candidate) continue; // e.g. 31st in a short month
    if (done(candidate)) break;
    take(candidate);
  }
  return result;
}

function step(start: Date, freq: Frequency, n: number): Date | null {
  switch (freq) {
    case 'DAILY':
      return withTime(addDays(startOfDay(start), n), start);
    case 'WEEKLY':
      return withTime(addDays(startOfDay(start), n * 7), start);
    case 'MONTHLY': {
      const d = new Date(start.getFullYear(), start.getMonth() + n, start.getDate(), start.getHours(), start.getMinutes());
      return d.getDate() === start.getDate() ? d : null;
    }
    case 'YEARLY': {
      const d = new Date(start.getFullYear() + n, start.getMonth(), start.getDate(), start.getHours(), start.getMinutes());
      // 29 February falls on the 28th in other years, so a birthday never goes missing.
      return d.getMonth() === start.getMonth() ? d : new Date(d.getFullYear(), start.getMonth() + 1, 0, start.getHours(), start.getMinutes());
    }
  }
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes());
}

function withTime(day: Date, time: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes(), time.getSeconds());
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
