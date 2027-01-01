/**
 * Kinroot plans, prices and limits. The same limits live in the database
 * (table plan_limits) so the server enforces them too; a test keeps the
 * two in step.
 */

export type PlanId = 'free' | 'plus' | 'pro' | 'family';

/** The plan whose features a person actually gets. Family gives Pro. */
export type FeatureTier = 'free' | 'plus' | 'pro';

export interface PlanLimits {
  /** null means unlimited. */
  maxJobs: number | null;
  maxDependents: number | null;
  /** Kids and teens within maxDependents; null when only maxDependents counts. */
  maxKidsTeens: number | null;
  /** Adults sharing the household, counting whoever set it up. */
  maxAdults: number | null;
}

export interface Plan {
  id: PlanId;
  name: string;
  tier: FeatureTier;
  monthlyPrice: { USD: number; AUD: number } | null;
  /** Set by hand: US prices are about 25% off 12 months; Australian prices differ per plan. */
  yearlyPrice: { USD: number; AUD: number } | null;
  limits: PlanLimits;
  /** How many people one subscription covers. */
  seats: number;
}

export const TRIAL_DAYS = 7;
export const FAMILY_MAX_PEOPLE = 6;

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    tier: 'free',
    monthlyPrice: null,
    yearlyPrice: null,
    limits: { maxJobs: 1, maxDependents: 3, maxKidsTeens: 2, maxAdults: 4 },
    seats: 1,
  },
  plus: {
    id: 'plus',
    name: 'Plus',
    tier: 'plus',
    monthlyPrice: { USD: 1.99, AUD: 2.99 },
    yearlyPrice: { USD: 17.99, AUD: 24.99 },
    limits: { maxJobs: 5, maxDependents: 6, maxKidsTeens: null, maxAdults: 4 },
    seats: 1,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tier: 'pro',
    monthlyPrice: { USD: 4.99, AUD: 7.99 },
    yearlyPrice: { USD: 44.99, AUD: 74.99 },
    limits: { maxJobs: null, maxDependents: null, maxKidsTeens: null, maxAdults: 4 },
    seats: 1,
  },
  family: {
    id: 'family',
    name: 'Family',
    tier: 'pro',
    monthlyPrice: { USD: 7.99, AUD: 9.99 },
    yearlyPrice: { USD: 71.99, AUD: 89.99 },
    limits: { maxJobs: null, maxDependents: null, maxKidsTeens: null, maxAdults: null },
    seats: FAMILY_MAX_PEOPLE,
  },
};

export const PLAN_ORDER: PlanId[] = ['free', 'plus', 'pro', 'family'];

export const PLAN_SUMMARIES: Record<PlanId, string> = {
  free: 'The essentials, shared by up to 4 adults and 2 kids or teens.',
  plus: 'For more than one job, with an income estimate and the full brief.',
  pro: 'No limits on jobs, clients or the people and pets you look after.',
  family: `Pro for up to ${FAMILY_MAX_PEOPLE} people, so everyone in the household gets it.`,
};

export interface ComparisonRow {
  label: string;
  /** true: included, false: not included, text: how much. */
  values: Record<PlanId, boolean | string>;
}

function limitText(limit: number | null): string {
  return limit === null ? 'No limit' : `${limit}`;
}

function everyPlan(value: (plan: Plan) => boolean | string): Record<PlanId, boolean | string> {
  return { free: value(PLANS.free), plus: value(PLANS.plus), pro: value(PLANS.pro), family: value(PLANS.family) };
}

/** What each plan includes, side by side. Only list what the app does today. */
export const PLAN_COMPARISON: ComparisonRow[] = [
  { label: 'Adults sharing the household', values: everyPlan((p) => limitText(p.limits.maxAdults)) },
  { label: 'Kids and teens', values: everyPlan((p) => limitText(p.limits.maxKidsTeens ?? p.limits.maxDependents)) },
  { label: 'All dependents and pets', values: everyPlan((p) => limitText(p.limits.maxDependents)) },
  { label: 'Jobs and clients', values: everyPlan((p) => limitText(p.limits.maxJobs)) },
  { label: 'Calendar and timeline', values: everyPlan(() => true) },
  { label: 'Work log and hours', values: everyPlan(() => true) },
  { label: 'Family routines and schedules', values: everyPlan(() => true) },
  { label: 'Shared shopping list', values: everyPlan(() => true) },
  { label: 'Morning brief', values: everyPlan((p) => (p.tier === 'free' ? 'Basic' : 'Full')) },
  { label: 'Income estimate', values: everyPlan((p) => p.tier !== 'free') },
  { label: 'Warning when plans clash', values: everyPlan((p) => p.tier === 'pro') },
  { label: 'Workouts, energy and habits', values: everyPlan(() => true) },
  { label: 'Sleep window around shifts', values: everyPlan((p) => p.tier !== 'free') },
  { label: 'Steps and sleep from your phone', values: everyPlan((p) => p.tier === 'pro') },
  { label: 'Start family challenges', values: everyPlan((p) => p.tier === 'pro') },
  { label: 'People who get the paid features', values: everyPlan((p) => (p.id === 'free' ? false : p.seats === 1 ? '1' : `Up to ${p.seats}`)) },
];

/** What everyone keeps without paying, in words: "Calendar and timeline", "Jobs and clients: 1". */
export function staysFree(): string[] {
  return PLAN_COMPARISON.flatMap(({ label, values }) => {
    const { free } = values;
    if (free === false) return [];
    return [free === true ? label : `${label}: ${free}`];
  });
}

/** What needs a paid plan once the launch offer ends, with the smallest plan that has it. */
export function needsPlan(): string[] {
  return PLAN_COMPARISON.flatMap(({ label, values }) => {
    const first = values.free === false ? PLAN_ORDER.find((id) => values[id] === true) : undefined;
    return first ? [`${label} (${PLANS[first].name})`] : [];
  });
}

/**
 * What a plan's button does for someone paying for `subscribed` (null when
 * they pay for nothing, which makes Free their plan).
 */
export function planAction(plan: PlanId, subscribed: PlanId | null): { kind: 'current' | 'subscribe' | 'change'; label: string } {
  const { name } = PLANS[plan];
  if (plan === (subscribed ?? 'free')) return { kind: 'current', label: 'Your current plan' };
  if (!subscribed) return { kind: 'subscribe', label: `Subscribe to ${name}` };
  return { kind: 'change', label: `Change to ${name}` };
}

/**
 * The plan to show as the person's own, and where it comes from. `effective`
 * is the plan whose features they get, which the server works out.
 */
export function planStatus(input: {
  effective: PlanId;
  subscribed: PlanId | null;
  offerOn: boolean;
  promoOn: boolean;
}): { plan: PlanId; note: string | null } {
  const { effective, subscribed, offerOn, promoOn } = input;
  // Family gives Pro features, so compare what the plans include, not their names.
  if (subscribed && planIncludes(subscribed, PLANS[effective].tier)) return { plan: subscribed, note: null };
  if (effective === 'free') return { plan: 'free', note: null };
  if (offerOn) return { plan: effective, note: 'free launch offer' };
  if (promoOn) return { plan: effective, note: 'promo code' };
  return { plan: effective, note: 'through a Family plan' };
}

const tierRank: Record<FeatureTier, number> = { free: 0, plus: 1, pro: 2 };

/** True when a plan includes features of the given tier. */
export function planIncludes(plan: PlanId, needed: FeatureTier): boolean {
  return tierRank[PLANS[plan].tier] >= tierRank[needed];
}

export function canAddJob(plan: PlanId, currentJobs: number): boolean {
  return underLimit(PLANS[plan].limits.maxJobs, currentJobs);
}

export function canAddDependent(plan: PlanId, currentDependents: number): boolean {
  return underLimit(PLANS[plan].limits.maxDependents, currentDependents);
}

export function canAddKidOrTeen(plan: PlanId, currentKidsTeens: number): boolean {
  return underLimit(PLANS[plan].limits.maxKidsTeens, currentKidsTeens);
}

/** Goes by the plan of the household's primary account holder. */
export function canAddAdult(plan: PlanId, currentAdults: number): boolean {
  return underLimit(PLANS[plan].limits.maxAdults, currentAdults);
}

/**
 * Dependents are shared by the household, so its limit is the most
 * generous plan among its adults.
 */
export function householdPlan(adultPlans: PlanId[]): PlanId {
  if (adultPlans.length === 0) return 'free';
  return adultPlans.reduce((best, plan) =>
    tierRank[PLANS[plan].tier] > tierRank[PLANS[best].tier] ? plan : best,
  );
}

export type BillingPeriod = 'month' | 'year';

export function formatPrice(plan: PlanId, currency: 'USD' | 'AUD', period: BillingPeriod = 'month'): string {
  const price = period === 'year' ? PLANS[plan].yearlyPrice : PLANS[plan].monthlyPrice;
  if (!price) return 'Free';
  const symbol = currency === 'USD' ? 'US$' : 'A$';
  return `${symbol}${price[currency].toFixed(2)} a ${period}`;
}

/** Just the figure, like "A$7.99", for where the words are beside it. */
export function priceFigure(plan: PlanId, currency: 'USD' | 'AUD', period: BillingPeriod): string {
  return formatPrice(plan, currency, period).split(' ')[0];
}

/** What a yearly price works out to, like "A$6.25 a month", rounded up so it never reads cheaper than it is. */
export function monthlyEquivalent(plan: PlanId, currency: 'USD' | 'AUD'): string | null {
  const price = PLANS[plan].yearlyPrice;
  if (!price) return null;
  const symbol = currency === 'USD' ? 'US$' : 'A$';
  return `${symbol}${(Math.ceil((price[currency] / 12) * 100 - 1e-9) / 100).toFixed(2)} a month`;
}

/**
 * What a plan for several people works out to per person, for example
 * "A$1.67 a person a month" for Family, rounded up so it never reads cheaper than it is. Null for plans that cover one person.
 */
export function perPersonPrice(plan: PlanId, currency: 'USD' | 'AUD', period: BillingPeriod = 'month'): string | null {
  const { seats } = PLANS[plan];
  const price = period === 'year' ? PLANS[plan].yearlyPrice : PLANS[plan].monthlyPrice;
  if (!price || seats <= 1) return null;
  const symbol = currency === 'USD' ? 'US$' : 'A$';
  return `${symbol}${(Math.ceil((price[currency] / seats) * 100 - 1e-9) / 100).toFixed(2)} a person a ${period}`;
}

/** How much a yearly plan saves against 12 monthly payments, in whole percent. */
export function yearlySaving(plan: PlanId, currency: 'USD' | 'AUD'): number {
  const { monthlyPrice, yearlyPrice } = PLANS[plan];
  if (!monthlyPrice || !yearlyPrice) return 0;
  return Math.round((1 - yearlyPrice[currency] / (monthlyPrice[currency] * 12)) * 100);
}

/**
 * Launch offer: everyone gets every feature free until this moment
 * (31 Jan 2027, 11:59 pm Sydney time). The server keeps the same date in
 * public.app_settings, which is what actually decides; change both to move it.
 */
export const FREE_ACCESS_UNTIL = new Date('2027-01-31T23:59:59+11:00');

/** The early testers' promo codes give Pro until the end of this day (Sydney), the same day for everyone. */
export const PROMO_PRO_UNTIL = new Date('2027-04-30T23:59:59+10:00');

export function freeAccessActive(now: Date = new Date(), until: Date = FREE_ACCESS_UNTIL): boolean {
  return now.getTime() <= until.getTime();
}

/** Promo codes look like KIN-ABCD-2345; case, spaces and dashes don't matter. */
export function normalisePromoCode(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isPromoCodeShape(text: string): boolean {
  return /^KIN[A-Z0-9]{8}$/.test(normalisePromoCode(text));
}

function underLimit(limit: number | null, current: number): boolean {
  return limit === null || current < limit;
}
