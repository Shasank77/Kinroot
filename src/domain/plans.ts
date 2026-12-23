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
}

export interface Plan {
  id: PlanId;
  name: string;
  tier: FeatureTier;
  monthlyPrice: { USD: number; AUD: number } | null;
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
    limits: { maxJobs: 1, maxDependents: 3 },
    seats: 1,
  },
  plus: {
    id: 'plus',
    name: 'Plus',
    tier: 'plus',
    monthlyPrice: { USD: 1.99, AUD: 2.99 },
    limits: { maxJobs: 5, maxDependents: 6 },
    seats: 1,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tier: 'pro',
    monthlyPrice: { USD: 4.99, AUD: 7.99 },
    limits: { maxJobs: null, maxDependents: null },
    seats: 1,
  },
  family: {
    id: 'family',
    name: 'Family',
    tier: 'pro',
    monthlyPrice: { USD: 7.99, AUD: 9.99 },
    limits: { maxJobs: null, maxDependents: null },
    seats: FAMILY_MAX_PEOPLE,
  },
};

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

export function formatPrice(plan: PlanId, currency: 'USD' | 'AUD'): string {
  const price = PLANS[plan].monthlyPrice;
  if (!price) return 'Free';
  const symbol = currency === 'USD' ? 'US$' : 'A$';
  return `${symbol}${price[currency].toFixed(2)} a month`;
}

function underLimit(limit: number | null, current: number): boolean {
  return limit === null || current < limit;
}
