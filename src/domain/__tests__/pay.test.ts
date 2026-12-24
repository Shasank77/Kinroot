import { estimateEntries, periodIncome, rateAt, totalIncome, type RateRule } from '../pay';
import type { Job, WorkEntry } from '../work';

const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min);

const cafe: Job = {
  id: 'cafe',
  householdId: 'h',
  memberId: 'm',
  name: 'Cafe',
  kind: 'employer',
  workType: null,
  payType: 'hourly',
  baseRate: 30,
  currency: 'AUD',
  payCycle: 'weekly',
  payCycleAnchor: null,
  colour: '#0F766E',
};
const site: Job = { ...cafe, id: 'site', name: 'Site', kind: 'client', payType: 'fixed_per_job', baseRate: 320 };

const rules: RateRule[] = [
  { kind: 'saturday', multiplier: 1.25, fixedRate: null },
  { kind: 'sunday', multiplier: 1.5, fixedRate: null },
  { kind: 'public_holiday', multiplier: 2.25, fixedRate: null },
  { kind: 'night', multiplier: 1.15, fixedRate: null, nightStart: '22:00', nightEnd: '06:00' },
  { kind: 'overtime', multiplier: 1.5, fixedRate: null, overtimeAfterHours: 8 },
];
const holidays = new Set(['2026-12-25']);

function entry(id: string, start: Date, end: Date, extra: Partial<WorkEntry> = {}): WorkEntry {
  return {
    id,
    jobId: 'cafe',
    memberId: 'm',
    kind: 'shift',
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    breakMinutes: 0,
    fixedAmount: null,
    status: 'planned',
    notes: null,
    ...extra,
  };
}

const byJob = new Map([['cafe', rules]]);

describe('pay rates', () => {
  it('uses the highest penalty that applies, not several stacked', () => {
    expect(rateAt(d(2026, 12, 23, 12), cafe, rules, holidays)).toBe(30); // Wednesday
    expect(rateAt(d(2026, 12, 26, 12), cafe, rules, holidays)).toBe(37.5); // Saturday
    expect(rateAt(d(2026, 12, 27, 23), cafe, rules, holidays)).toBe(45); // Sunday night: Sunday beats night
    expect(rateAt(d(2026, 12, 25, 12), cafe, rules, holidays)).toBe(67.5); // Christmas Day
    expect(rateAt(d(2026, 12, 23, 23), cafe, rules, holidays)).toBeCloseTo(34.5); // weekday night
  });
});

describe('estimates', () => {
  it('pays a plain weekday shift less its unpaid break', () => {
    const [pay] = estimateEntries([entry('a', d(2026, 12, 23, 9), d(2026, 12, 23, 13), { breakMinutes: 30 })], [cafe], byJob, holidays);
    expect(pay.amount).toBe(105); // 3.5 h at $30
  });

  it('pays overtime to the cent when there is an unpaid break', () => {
    const [pay] = estimateEntries(
      [entry('a', d(2026, 12, 22, 7), d(2026, 12, 22, 19), { breakMinutes: 60 })],
      [{ ...cafe, baseRate: 40 }],
      byJob,
      holidays,
    );
    expect(pay.amount).toBe(500); // 8 h at $40 + 3 h at $60
  });

  it('splits a shift that runs into the night', () => {
    const [pay] = estimateEntries([entry('a', d(2026, 12, 23, 20), d(2026, 12, 23, 23))], [cafe], byJob, holidays);
    expect(pay.amount).toBe(94.5); // 2 h at $30 + 1 h at $34.50
  });

  describe('afternoon loading', () => {
    const afternoon: RateRule = { kind: 'afternoon', multiplier: 1.15, fixedRate: null, shiftEndsAfter: '18:00', shiftEndsBy: '00:00' };
    const pay = (start: Date, end: Date, withRules: RateRule[] = [afternoon], extra: Partial<WorkEntry> = {}) =>
      estimateEntries([entry('a', start, end, extra)], [cafe], new Map([['cafe', withRules]]), holidays)[0].amount;

    it('covers the whole shift when it finishes in the evening', () => {
      expect(pay(d(2026, 12, 23, 14), d(2026, 12, 23, 22))).toBe(276); // 8 h at $34.50
      expect(pay(d(2026, 12, 23, 14), d(2026, 12, 23, 22), [afternoon], { breakMinutes: 30 })).toBe(258.75);
      expect(pay(d(2026, 12, 23, 16), d(2026, 12, 24, 0))).toBe(276); // midnight still counts
    });

    it('leaves day shifts, night shifts and weekends alone', () => {
      expect(pay(d(2026, 12, 23, 10), d(2026, 12, 23, 18))).toBe(240); // finishes at 6 pm, not after
      expect(pay(d(2026, 12, 23, 17), d(2026, 12, 24, 1))).toBe(240); // finishes after midnight
      expect(pay(d(2026, 12, 23, 22), d(2026, 12, 24, 6))).toBe(240);
      expect(pay(d(2026, 12, 26, 14), d(2026, 12, 26, 22))).toBe(240); // Saturday
    });

    it('can finish past midnight when the job says so', () => {
      expect(pay(d(2026, 12, 23, 17), d(2026, 12, 24, 1), [{ ...afternoon, shiftEndsBy: '01:00' }])).toBe(276);
    });

    it('is not added on top of a higher rate', () => {
      expect(pay(d(2026, 12, 25, 14), d(2026, 12, 25, 22), [...rules, afternoon])).toBe(540); // Christmas Day at 2.25x
      expect(pay(d(2026, 12, 23, 12), d(2026, 12, 23, 22), [...rules, afternoon])).toBe(366); // 8 h at $34.50 + 2 h overtime at $45
    });
  });

  it('pays overtime past 8 hours in a day, across two shifts', () => {
    const pays = estimateEntries(
      [entry('a', d(2026, 12, 23, 6), d(2026, 12, 23, 12)), entry('b', d(2026, 12, 23, 13), d(2026, 12, 23, 17))],
      [cafe],
      byJob,
      holidays,
    );
    expect(pays.map((p) => p.amount)).toEqual([180, 150]); // 6 h, then 2 h normal + 2 h at 1.5x
  });

  it('pays fixed-price and day-rate work at its amount', () => {
    const [pay] = estimateEntries([entry('s', d(2026, 12, 23, 7), d(2026, 12, 23, 11), { jobId: 'site', fixedAmount: 400 })], [cafe, site], byJob, holidays);
    expect(pay.amount).toBe(400);
    const [fallback] = estimateEntries([entry('s', d(2026, 12, 23, 7), d(2026, 12, 23, 11), { jobId: 'site' })], [site], new Map(), holidays);
    expect(fallback.amount).toBe(320);
  });

  it('totals income for a period, by job', () => {
    const entries = [
      entry('a', d(2026, 12, 23, 9), d(2026, 12, 23, 13)),
      entry('s', d(2026, 12, 24, 7), d(2026, 12, 24, 11), { jobId: 'site' }),
      entry('z', d(2026, 12, 30, 9), d(2026, 12, 30, 10)),
    ];
    const pays = estimateEntries(entries, [cafe, site], byJob, holidays);
    const week = totalIncome(pays, entries, d(2026, 12, 21), d(2026, 12, 28));
    expect(week.total).toBe(440);
    expect(week.byJob.get('site')).toBe(320);
  });

  it('splits a pay period into work that is over and work still to come', () => {
    const entries = [
      entry('done', d(2026, 12, 22, 9), d(2026, 12, 22, 13)), // $120
      entry('now', d(2026, 12, 23, 9), d(2026, 12, 23, 13)), // $120, still going
      entry('later', d(2026, 12, 24, 9), d(2026, 12, 24, 11)), // $60
      entry('next period', d(2026, 12, 29, 9), d(2026, 12, 29, 13)),
    ];
    const pays = estimateEntries(entries, [cafe], byJob, holidays);
    const period = { start: d(2026, 12, 21), end: d(2026, 12, 28) };
    expect(periodIncome(pays, entries, period, d(2026, 12, 23, 10))).toEqual({ soFar: 120, planned: 180 });
    expect(totalIncome(pays, entries, period.start, period.end).total).toBe(300);
  });
});
