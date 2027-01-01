import { isWorkOn, copyEntriesForward, entryHours, formatHours, overlappingEntry, payPeriodFor, splitHours, summariseHours, type Job, type WorkEntry } from '../work';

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

  it('splits hours into work that is done and work still to come', () => {
    const entries = [
      entry({ id: 'over', startsAt: d(2026, 12, 24, 7).toISOString(), endsAt: d(2026, 12, 24, 9).toISOString() }),
      entry({ id: 'going', startsAt: d(2026, 12, 24, 10).toISOString(), endsAt: d(2026, 12, 24, 14).toISOString() }),
      entry({ id: 'ticked', startsAt: d(2026, 12, 24, 15).toISOString(), endsAt: d(2026, 12, 24, 16).toISOString(), status: 'done' }),
    ];
    expect(splitHours(entries, d(2026, 12, 24), d(2026, 12, 25), d(2026, 12, 24, 12))).toEqual({ soFar: 3, planned: 4 });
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
    const [copy] = copyEntriesForward([entry({ status: 'done' })], []);
    expect(new Date(copy.startsAt)).toEqual(d(2026, 12, 31, 12));
    expect(copy.status).toBe('planned');
  });

  it('leaves out earnings that differ each time, and keeps set prices', () => {
    const uber = { id: 'uber', kind: 'client', workType: 'rideshare', payType: 'fixed_per_job' } as Job;
    const site = { ...uber, id: 'site', workType: null } as Job;
    const copies = copyEntriesForward([entry({ jobId: 'uber', fixedAmount: 184 }), entry({ jobId: 'site', fixedAmount: 320 })], [uber, site]);
    expect(copies.map((c) => c.fixedAmount)).toEqual([null, 320]);
  });
});

describe('overlapping work', () => {
  const at = (h: number) => new Date(2026, 11, 24, h).toISOString();
  const shift = (startsAt: string, endsAt: string, jobId = 'j1') => entry({ id: 'e1', jobId, startsAt, endsAt });
  const job = (payType: Job['payType']) => ({ id: 'j1', payType }) as Job;
  const logged = [shift(at(9), at(17))];

  it('finds work logged twice at the same job', () => {
    expect(overlappingEntry(shift(at(16), at(20)), job('hourly'), logged, 'new')?.id).toBe('e1');
    expect(overlappingEntry(shift(at(17), at(20)), job('hourly'), logged, 'new')).toBeUndefined();
  });

  it('allows the entry itself, another job, and jobs priced per job', () => {
    expect(overlappingEntry(shift(at(10), at(17)), job('hourly'), logged, 'e1')).toBeUndefined();
    expect(overlappingEntry(shift(at(10), at(17), 'j2'), job('hourly'), logged, 'new')).toBeUndefined();
    expect(overlappingEntry(shift(at(10), at(17)), job('fixed_per_job'), logged, 'new')).toBeUndefined();
  });
});

it('knows which work is under way', () => {
  const shift = { status: 'planned' as const, startsAt: '2026-12-31T01:00:00Z', endsAt: '2026-12-31T05:00:00Z' };
  const at = (time: string) => new Date(`2026-12-31T${time}:00Z`);
  expect(isWorkOn(shift, at('00:59'))).toBe(false);
  expect(isWorkOn(shift, at('01:00'))).toBe(true);
  expect(isWorkOn(shift, at('05:00'))).toBe(false);
  expect(isWorkOn({ ...shift, status: 'done' }, at('02:00'))).toBe(false);
  expect(isWorkOn({ ...shift, off: 'paid' }, at('02:00'))).toBe(false);
});
