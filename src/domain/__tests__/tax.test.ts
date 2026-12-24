import { estimateTax, forecastPay, taxYearFor, taxYearLabel, type TaxDetails } from '../tax';
import type { Job, WorkEntry } from '../work';

const none: TaxDetails = { filing: 'single', otherPay: 0, deductions: 0 };
const wages = (employer: number) => ({ employer, client: 0 });
const part = (e: ReturnType<typeof estimateTax>, label: string) => e.parts.find((p) => p.label === label)?.amount;

describe('tax years', () => {
  it('runs July to June in Australia and January to December in the US', () => {
    expect(taxYearFor(new Date(2027, 5, 30), 'AU').startYear).toBe(2026);
    expect(taxYearFor(new Date(2027, 6, 1), 'AU').startYear).toBe(2027);
    expect(taxYearFor(new Date(2026, 11, 31), 'US').startYear).toBe(2026);
    expect(taxYearLabel(2026, 'AU')).toBe('2026-27');
    expect(taxYearLabel(2026, 'US')).toBe('2026');
  });
});

describe('Australian estimate, 2026-27', () => {
  it('matches the ATO table for 100,000 of taxable income', () => {
    const e = estimateTax('AU', wages(101_000), none, 2026);
    expect(e.taxableIncome).toBe(100_000);
    expect(part(e, 'Income tax')).toBeCloseTo(4_020 + 55_000 * 0.3);
    expect(part(e, 'Medicare levy')).toBeCloseTo(2_000);
    expect(e.afterTax).toBeCloseTo(101_000 - 22_520);
  });

  it('matches the ATO base amounts at the top brackets', () => {
    expect(part(estimateTax('AU', wages(136_000), none, 2026), 'Income tax')).toBeCloseTo(31_020);
    expect(part(estimateTax('AU', wages(191_000), none, 2026), 'Income tax')).toBeCloseTo(51_370);
  });

  it('charges nothing on a low income and never goes below zero', () => {
    const e = estimateTax('AU', wages(20_000), none, 2026);
    expect(e.tax).toBe(0);
    expect(e.afterTax).toBe(20_000);
    expect(estimateTax('AU', wages(0), none, 2026)).toMatchObject({ taxableIncome: 0, tax: 0, averageRate: 0 });
  });

  it('phases in the Medicare levy above the low-income threshold', () => {
    expect(part(estimateTax('AU', wages(31_000), none, 2026), 'Medicare levy')).toBeCloseTo((30_000 - 28_011) * 0.1);
  });

  it('takes the low income offset off the tax', () => {
    expect(part(estimateTax('AU', wages(46_000), none, 2026), 'Income tax')).toBeCloseTo(4_020 - 325);
  });

  it('gives the standard deduction on wages only, or the real deductions when higher', () => {
    expect(estimateTax('AU', { employer: 0, client: 50_000 }, none, 2026).taxableIncome).toBe(50_000);
    expect(estimateTax('AU', { employer: 400, client: 50_000 }, none, 2026).taxableIncome).toBe(50_000);
    expect(estimateTax('AU', wages(50_000), { ...none, deductions: 3_000 }, 2026).taxableIncome).toBe(47_000);
  });
});

describe('US estimate', () => {
  it('works out federal tax, Social Security and Medicare on 2026 wages', () => {
    const e = estimateTax('US', wages(66_100), none, 2026);
    expect(e.taxableIncome).toBe(50_000);
    expect(part(e, 'Federal income tax')).toBeCloseTo(1_240 + 37_600 * 0.12);
    expect(part(e, 'Social Security and Medicare')).toBeCloseTo(66_100 * 0.0765);
  });

  it('uses the filing status and the year', () => {
    expect(estimateTax('US', wages(60_000), { ...none, filing: 'married' }, 2026).taxableIncome).toBe(27_800);
    expect(estimateTax('US', wages(60_000), { ...none, filing: 'head' }, 2027).taxableIncome).toBe(35_075);
  });

  it('charges self-employment tax on client work and deducts half of it', () => {
    const e = estimateTax('US', { employer: 0, client: 50_000 }, none, 2026);
    const selfTax = 50_000 * 0.9235 * 0.153;
    expect(part(e, 'Self-employment tax')).toBeCloseTo(selfTax);
    expect(e.taxableIncome).toBeCloseTo(50_000 - selfTax / 2 - 16_100);
  });

  it('caps Social Security and adds the extra Medicare tax on high pay', () => {
    expect(part(estimateTax('US', wages(300_000), none, 2026), 'Social Security and Medicare')).toBeCloseTo(
      184_500 * 0.062 + 300_000 * 0.0145 + 100_000 * 0.009,
    );
  });
});

it('uses the closest listed rates for other years, and says which', () => {
  expect(estimateTax('AU', wages(50_000), none, 2028).ratesYear).toBe(2026);
  expect(estimateTax('US', wages(50_000), none, 2029).ratesYear).toBe(2027);
});

describe('full-year forecast', () => {
  const year = taxYearFor(new Date(2026, 11, 23), 'AU');
  const weekEnd = new Date(2026, 11, 28);
  const now = new Date(2026, 11, 23, 12);
  const jobs = [{ id: 'e', kind: 'employer' }, { id: 'c', kind: 'client' }] as Job[];
  const entry = (id: string, day: Date, hours = 1) =>
    ({ id, startsAt: day.toISOString(), endsAt: new Date(day.getTime() + hours * 3_600_000).toISOString() }) as WorkEntry;
  const pay = (entryId: string, jobId: string, amount: number) => ({ entryId, jobId, amount, hours: 1 });

  it('carries the weekly average to the end of the tax year', () => {
    const entries = [entry('1', new Date(2026, 11, 15, 9)), entry('2', new Date(2026, 11, 22, 9)), entry('3', new Date(2026, 11, 26, 9))];
    const f = forecastPay([pay('1', 'e', 1_000), pay('2', 'c', 400), pay('3', 'e', 600)], entries, jobs, year, weekEnd, now)!;
    const weeks = 2 + 185 / 7; // 28 Dec to 30 Jun is 185 days
    expect(f.soFar).toBe(1_400);
    expect(f.fullYear.employer).toBeCloseTo(800 * weeks);
    expect(f.fullYear.client).toBeCloseTo(200 * weeks);
  });

  it('counts a shift as earned once it is over, not when it starts', () => {
    const f = forecastPay([pay('1', 'e', 300)], [entry('1', new Date(2026, 11, 23, 9), 8)], jobs, year, weekEnd, now)!;
    expect(f.soFar).toBe(0);
  });

  it('ignores work outside the tax year and gives nothing without work', () => {
    const entries = [entry('1', new Date(2026, 5, 30, 9))];
    expect(forecastPay([pay('1', 'e', 1_000)], entries, jobs, year, weekEnd, now)).toBeNull();
  });
});
