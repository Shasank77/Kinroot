import { readFileSync } from 'fs';
import { join } from 'path';

import {
  canAddDependent,
  canAddJob,
  FAMILY_MAX_PEOPLE,
  formatPrice,
  freeAccessActive,
  isPromoCodeShape,
  normalisePromoCode,
  yearlySaving,
  householdPlan,
  planIncludes,
  PLANS,
  TRIAL_DAYS,
  type PlanId,
} from '../plans';

describe('plans', () => {
  it('matches the agreed prices', () => {
    expect(PLANS.plus.monthlyPrice).toEqual({ USD: 1.99, AUD: 2.99 });
    expect(PLANS.pro.monthlyPrice).toEqual({ USD: 4.99, AUD: 7.99 });
    expect(PLANS.family.monthlyPrice).toEqual({ USD: 7.99, AUD: 9.99 });
    expect(PLANS.free.monthlyPrice).toBeNull();
  });

  it('offers a 7-day trial and a Family plan for 6 people', () => {
    expect(TRIAL_DAYS).toBe(7);
    expect(FAMILY_MAX_PEOPLE).toBe(6);
    expect(PLANS.family.seats).toBe(6);
  });

  it('limits jobs by plan', () => {
    expect(canAddJob('free', 0)).toBe(true);
    expect(canAddJob('free', 1)).toBe(false);
    expect(canAddJob('plus', 4)).toBe(true);
    expect(canAddJob('plus', 5)).toBe(false);
    expect(canAddJob('pro', 500)).toBe(true);
  });

  it('limits dependents by plan', () => {
    expect(canAddDependent('free', 2)).toBe(true);
    expect(canAddDependent('free', 3)).toBe(false);
    expect(canAddDependent('plus', 6)).toBe(false);
    expect(canAddDependent('family', 40)).toBe(true);
  });

  it('gives Family members Pro features', () => {
    expect(planIncludes('family', 'pro')).toBe(true);
    expect(planIncludes('plus', 'pro')).toBe(false);
    expect(planIncludes('plus', 'plus')).toBe(true);
    expect(planIncludes('free', 'plus')).toBe(false);
  });

  it('uses the best adult plan for the household', () => {
    expect(householdPlan([])).toBe('free');
    expect(householdPlan(['free', 'plus'])).toBe('plus');
    expect(householdPlan(['plus', 'family', 'free'])).toBe('family');
  });

  it('formats prices for each currency', () => {
    expect(formatPrice('plus', 'AUD')).toBe('A$2.99 a month');
    expect(formatPrice('pro', 'USD')).toBe('US$4.99 a month');
    expect(formatPrice('free', 'AUD')).toBe('Free');
  });

  it('keeps the database plan_limits in step with the app', () => {
    const sql = readFileSync(
      join(__dirname, '../../../supabase/migrations/20261223000000_foundation.sql'),
      'utf8',
    );
    const rows = [...sql.matchAll(/\('(free|plus|pro|family)', (\w+), (\w+)\)/g)];
    expect(rows).toHaveLength(4);
    for (const [, plan, jobs, dependents] of rows) {
      const limits = PLANS[plan as PlanId].limits;
      expect(jobs === 'null' ? null : Number(jobs)).toBe(limits.maxJobs);
      expect(dependents === 'null' ? null : Number(dependents)).toBe(limits.maxDependents);
    }
  });
});

describe('yearly plans and the launch offer', () => {
  it('prices yearly plans as agreed on 23 Dec 2026', () => {
    expect(formatPrice('plus', 'AUD', 'year')).toBe('A$24.99 a year');
    expect(formatPrice('pro', 'AUD', 'year')).toBe('A$74.99 a year');
    expect(formatPrice('family', 'AUD', 'year')).toBe('A$89.99 a year');
    expect(formatPrice('plus', 'USD', 'year')).toBe('US$17.99 a year');
    expect(formatPrice('pro', 'USD', 'year')).toBe('US$44.99 a year');
    expect(formatPrice('family', 'USD', 'year')).toBe('US$71.99 a year');
    expect(yearlySaving('plus', 'AUD')).toBe(30);
    expect(yearlySaving('pro', 'AUD')).toBe(22);
    expect(yearlySaving('pro', 'USD')).toBe(25);
  });

  it('keeps everything free until the end of 31 Jan 2027 in Sydney', () => {
    expect(freeAccessActive(new Date('2027-01-31T12:00:00Z'))).toBe(true);
    expect(freeAccessActive(new Date('2027-01-31T13:00:00Z'))).toBe(false);
  });

  it('reads promo codes however they are typed', () => {
    expect(normalisePromoCode(' kin-abcd-2345 ')).toBe('KINABCD2345');
    expect(isPromoCodeShape('kin abcd 2345')).toBe(true);
    expect(isPromoCodeShape('KIN-ABC')).toBe(false);
  });
});
