/**
 * Estimated taxable income, tax and after-tax income for a full tax year,
 * for Australia and the United States only. Estimates, not tax advice.
 *
 * Sources (checked 23 Dec 2026):
 *   - Australia 2026-27: ATO resident rates, low income tax offset and
 *     standard deduction for work-related expenses. The ATO has not published
 *     2026-27 Medicare levy thresholds yet, so the 2025-26 ones are used.
 *   - US 2026: IRS Rev. Proc. 2025-32. US 2027: IRS Rev. Proc. 2026-35.
 *     Social Security wage bases: ssa.gov/oact/cola/cbb.html.
 * Add each new tax year here. A year that isn't listed uses the closest one,
 * and the card says so.
 */
import type { EntryPay } from './pay';
import { addDays } from './recurrence';
import { isWorked, type Job, type WorkEntry } from './work';

export type TaxCountry = 'AU' | 'US';
export type UsFilingStatus = 'single' | 'married' | 'head';

export const TAX_COUNTRY_LABELS: Record<TaxCountry, string> = { AU: 'Australia', US: 'United States' };
export const US_FILING_LABELS: Record<UsFilingStatus, string> = {
  single: 'Single',
  married: 'Married filing jointly',
  head: 'Head of household',
};

export interface TaxDetails {
  filing: UsFilingStatus;
  /** Pay this tax year that isn't logged in Kinroot. */
  otherPay: number;
  /** Deductions for the whole tax year. */
  deductions: number;
}

/** The countries with a tax estimate. Everywhere else shows gross income only. */
export function taxCountryOf(country: string): TaxCountry | null {
  return country === 'AU' || country === 'US' ? country : null;
}

/** [taxable income above this, rate on each dollar above it] */
type Bracket = readonly [over: number, rate: number];

const AU_YEARS = {
  2026: {
    brackets: [[18_200, 0.15], [45_000, 0.3], [135_000, 0.37], [190_000, 0.45]] as Bracket[],
    standardDeduction: 1_000,
    levyLower: 28_011,
  },
};

const US_YEARS = {
  2026: {
    socialSecurityCap: 184_500,
    standardDeduction: { single: 16_100, married: 32_200, head: 24_150 },
    brackets: {
      single: [[0, 0.1], [12_400, 0.12], [50_400, 0.22], [105_700, 0.24], [201_775, 0.32], [256_225, 0.35], [640_600, 0.37]],
      married: [[0, 0.1], [24_800, 0.12], [100_800, 0.22], [211_400, 0.24], [403_550, 0.32], [512_450, 0.35], [768_700, 0.37]],
      head: [[0, 0.1], [17_700, 0.12], [67_450, 0.22], [105_700, 0.24], [201_750, 0.32], [256_200, 0.35], [640_600, 0.37]],
    } as Record<UsFilingStatus, Bracket[]>,
  },
  2027: {
    socialSecurityCap: 192_300,
    standardDeduction: { single: 16_600, married: 33_200, head: 24_925 },
    brackets: {
      single: [[0, 0.1], [12_800, 0.12], [52_025, 0.22], [109_125, 0.24], [208_325, 0.32], [264_550, 0.35], [661_375, 0.37]],
      married: [[0, 0.1], [25_600, 0.12], [104_050, 0.22], [218_250, 0.24], [416_650, 0.32], [529_100, 0.35], [793_650, 0.37]],
      head: [[0, 0.1], [18_250, 0.12], [69_650, 0.22], [109_100, 0.24], [208_300, 0.32], [264_550, 0.35], [661_350, 0.37]],
    } as Record<UsFilingStatus, Bracket[]>,
  },
};

/** The listed year closest to the one asked for. */
function closestYear<T>(years: Record<number, T>, year: number): { year: number; rates: T } {
  const best = Object.keys(years)
    .map(Number)
    .reduce((a, b) => (Math.abs(b - year) < Math.abs(a - year) ? b : a));
  return { year: best, rates: years[best] };
}

export interface TaxYear {
  startYear: number;
  start: Date;
  end: Date; // exclusive
}

/** Australia's tax year runs July to June; the US uses the calendar year. */
export function taxYearFor(day: Date, country: TaxCountry): TaxYear {
  const month = country === 'AU' ? 6 : 0;
  const startYear = day.getMonth() >= month ? day.getFullYear() : day.getFullYear() - 1;
  return { startYear, start: new Date(startYear, month, 1), end: new Date(startYear + 1, month, 1) };
}

/** "2026-27" for Australia, "2026" for the US. */
export function taxYearLabel(startYear: number, country: TaxCountry): string {
  return country === 'AU' ? `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}` : String(startYear);
}

export interface YearPay {
  /** Pay from employers, which has tax taken out. */
  employer: number;
  /** Money from clients, as a sole trader or self-employed person. */
  client: number;
}

export interface PayForecast {
  /** Pay for work done since the start of the tax year. */
  soFar: number;
  fullYear: YearPay;
}

/**
 * Pay for the whole tax year if the person keeps working at the same pace.
 * The pace is the weekly average from the first week with logged work to the
 * end of this week, planned entries included. Weeks before the first logged
 * one count as no pay. Null when nothing is logged to work from.
 */
export function forecastPay(pays: EntryPay[], entries: WorkEntry[], jobs: Job[], year: TaxYear, weekEnd: Date, now: Date): PayForecast | null {
  const startById = new Map(entries.map((e) => [e.id, new Date(e.startsAt)]));
  const worked = new Set(entries.filter((e) => isWorked(e, now)).map((e) => e.id));
  const kindById = new Map(jobs.map((j) => [j.id, j.kind]));
  const until = weekEnd < year.end ? weekEnd : year.end;
  const logged: YearPay = { employer: 0, client: 0 };
  let soFar = 0;
  let first: Date | null = null;

  for (const pay of pays) {
    const start = startById.get(pay.entryId);
    const kind = kindById.get(pay.jobId);
    if (!start || !kind || start < year.start || start >= until) continue;
    logged[kind] += pay.amount;
    if (worked.has(pay.entryId)) soFar += pay.amount;
    if (!first || start < first) first = start;
  }
  if (!first) return null;

  const firstDay = new Date(first.getFullYear(), first.getMonth(), first.getDate());
  const monday = addDays(firstDay, -((firstDay.getDay() + 6) % 7));
  const from = monday > year.start ? monday : year.start;
  const days = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000);
  const scale = 1 + days(until, year.end) / Math.max(1, days(from, until));
  return { soFar, fullYear: { employer: logged.employer * scale, client: logged.client * scale } };
}

export interface TaxEstimate {
  /** All pay for the year, before tax. */
  pay: number;
  /** What was taken off to get to taxable income. */
  deductions: number;
  taxableIncome: number;
  parts: { label: string; amount: number }[];
  tax: number;
  afterTax: number;
  /** Tax as a share of pay, 0 to 1. */
  averageRate: number;
  /** The tax year whose rates were used. */
  ratesYear: number;
}

function bracketTax(income: number, brackets: Bracket[]): number {
  return brackets.reduce((sum, [over, rate], i) => {
    const top = brackets[i + 1]?.[0] ?? Infinity;
    return sum + Math.max(0, Math.min(income, top) - over) * rate;
  }, 0);
}

/** Low income tax offset: up to $700, gone by $66,667. */
function lowIncomeOffset(income: number): number {
  if (income <= 37_500) return 700;
  if (income <= 45_000) return 700 - (income - 37_500) * 0.05;
  return Math.max(0, 325 - (income - 45_000) * 0.015);
}

function summarise(pay: number, taxableIncome: number, parts: TaxEstimate['parts'], ratesYear: number): TaxEstimate {
  const tax = parts.reduce((sum, p) => sum + p.amount, 0);
  return {
    pay,
    deductions: pay - taxableIncome,
    taxableIncome,
    parts: parts.filter((p) => p.amount > 0),
    tax,
    afterTax: pay - tax,
    averageRate: pay > 0 ? tax / pay : 0,
    ratesYear,
  };
}

/** An Australian resident for tax, single for the Medicare levy. */
function estimateAu(pay: YearPay, details: TaxDetails, year: number): TaxEstimate {
  const { year: ratesYear, rates } = closestYear(AU_YEARS, year);
  const wages = pay.employer + details.otherPay;
  const gross = wages + pay.client;
  // The standard deduction is capped at wages and shrinks as real expenses are claimed.
  const deduction = Math.max(details.deductions, Math.min(rates.standardDeduction, wages));
  const taxable = Math.max(0, gross - deduction);
  const incomeTax = Math.max(0, bracketTax(taxable, rates.brackets) - lowIncomeOffset(taxable));
  // 2% of taxable income, phased in at 10% above the low-income threshold.
  const levy = Math.min(taxable * 0.02, Math.max(0, taxable - rates.levyLower) * 0.1);
  return summarise(gross, taxable, [
    { label: 'Income tax', amount: incomeTax },
    { label: 'Medicare levy', amount: levy },
  ], ratesYear);
}

/** US federal tax only: income tax, Social Security, Medicare and self-employment tax. */
function estimateUs(pay: YearPay, details: TaxDetails, year: number): TaxEstimate {
  const { year: ratesYear, rates } = closestYear(US_YEARS, year);
  const wages = pay.employer + details.otherPay;
  const gross = wages + pay.client;

  const wageSocialSecurity = Math.min(wages, rates.socialSecurityCap) * 0.062;
  const wageMedicare = wages * 0.0145;
  // Self-employment tax applies to 92.35% of earnings, from $400 a year.
  const selfEarnings = pay.client * 0.9235 >= 400 ? pay.client * 0.9235 : 0;
  const selfTax = Math.min(selfEarnings, Math.max(0, rates.socialSecurityCap - wages)) * 0.124 + selfEarnings * 0.029;
  const extraMedicare = Math.max(0, wages + selfEarnings - (details.filing === 'married' ? 250_000 : 200_000)) * 0.009;

  const deduction = selfTax / 2 + Math.max(details.deductions, rates.standardDeduction[details.filing]);
  const taxable = Math.max(0, gross - deduction);
  return summarise(gross, taxable, [
    { label: 'Federal income tax', amount: bracketTax(taxable, rates.brackets[details.filing]) },
    { label: 'Social Security and Medicare', amount: wageSocialSecurity + wageMedicare + extraMedicare },
    { label: 'Self-employment tax', amount: selfTax },
  ], ratesYear);
}

/** The tax estimate for a year's pay. `year` is the year the tax year starts in. */
export function estimateTax(country: TaxCountry, pay: YearPay, details: TaxDetails, year: number): TaxEstimate {
  return country === 'AU' ? estimateAu(pay, details, year) : estimateUs(pay, details, year);
}
