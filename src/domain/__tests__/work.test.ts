import { copyEntriesForward, entryHours, formatHours, payPeriodFor, summariseHours, type WorkEntry } from '../work';

const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min);

function entry(partial: Partial<WorkEntry>): WorkEntry {
  return {
    id: 'w1',
    jobId: 'cafe',
    memberId: 'sam',
    kind: 'shift',
    startsAt: d(2026, 12, 24, 12).toISOString(),
    endsAt: d(2026, 12, 24, 16).toISOString(),
    breakMinutes: 0,
    fixedAmount: null,
    status: 'planned',
    notes: null,
    ...partial,
  };
}

describe('work hours', () => {
  it('takes breaks off and never goes below zero', () => {
    expect(entryHours(entry({ breakMinutes: 30 }))).toBe(3.5);
    expect(entryHours(entry({ breakMinutes: 600 }))).toBe(0);
  });

  it('summarises several jobs in one day', () => {
    const entries = [
      entry({ id: 'a', jobId: 'site', startsAt: d(2026, 12, 24, 7).toISOString(), endsAt: d(2026, 12, 24, 11).toISOString() }),
      entry({ id: 'b', jobId: 'cafe', breakMinutes: 30 }),
      entry({ id: 'c', jobId: 'cafe', startsAt: d(2026, 12, 26, 9).toISOString(), endsAt: d(2026, 12, 26, 10).toISOString() }),
    ];
    const day = summariseHours(entries, d(2026, 12, 24), d(2026, 12, 25));
    expect(day.totalHours).toBe(7.5);
    expect(day.byJob).toEqual([
      { jobId: 'site', hours: 4, entries: 1 },
      { jobId: 'cafe', hours: 3.5, entries: 1 },
    ]);
    expect(summariseHours(entries, d(2026, 12, 21), d(2026, 12, 28)).entries).toBe(3);
  });

  it('formats hours', () => {
    expect(formatHours(7.5)).toBe('7.5 h');
    expect(formatHours(0.75)).toBe('45 min');
    expect(formatHours(0)).toBe('0 h');
    expect(formatHours(26.333333)).toBe('26.33 h');
  });
});

describe('pay periods', () => {
  it('runs weekly periods from Monday by default', () => {
    const p = payPeriodFor(d(2026, 12, 24), 'weekly', null); // Thursday
    expect(p.start).toEqual(d(2026, 12, 21));
    expect(p.end).toEqual(d(2026, 12, 28));
  });

  it('runs fortnightly periods from the anchor, before or after it', () => {
    expect(payPeriodFor(d(2026, 12, 24), 'fortnightly', '2026-12-17').start).toEqual(d(2026, 12, 17));
    expect(payPeriodFor(d(2026, 12, 31), 'fortnightly', '2026-12-17').start).toEqual(d(2026, 12, 31));
    expect(payPeriodFor(d(2026, 12, 10), 'fortnightly', '2026-12-17').start).toEqual(d(2026, 12, 3));
  });

  it('runs monthly periods from the anchor day', () => {
    expect(payPeriodFor(d(2026, 12, 24), 'monthly', null)).toEqual({ start: d(2026, 12, 1), end: d(2027, 1, 1) });
    expect(payPeriodFor(d(2026, 12, 10), 'monthly', '2026-01-15')).toEqual({ start: d(2026, 11, 15), end: d(2026, 12, 15) });
  });
});

describe('copy last week', () => {
  it('moves entries a week ahead as planned', () => {
    const [copy] = copyEntriesForward([entry({ status: 'done' })]);
    expect(new Date(copy.startsAt)).toEqual(d(2026, 12, 31, 12));
    expect(copy.status).toBe('planned');
  });
});
