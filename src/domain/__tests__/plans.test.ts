import { readFileSync } from 'fs';
import { join } from 'path';

import {
  canAddAdult,
  canAddDependent,
  canAddJob,
  canAddKidOrTeen,
  FAMILY_MAX_PEOPLE,
  formatPrice,
  freeAccessActive,
  isPromoCodeShape,
  normalisePromoCode,
  perPersonPrice,
  yearlySaving,
  householdPlan,
  planAction,
  planIncludes,
  planStatus,
  PLAN_COMPARISON,
  monthlyEquivalent,
  needsPlan,
  priceFigure,
  staysFree,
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

  it('lets 4 adults and 2 kids or teens share for free', () => {
    expect(canAddAdult('free', 3)).toBe(true);
    expect(canAddAdult('free', 4)).toBe(false);
    expect(canAddAdult('pro', 4)).toBe(false);
    expect(canAddAdult('family', 4)).toBe(true);
    expect(canAddKidOrTeen('free', 1)).toBe(true);
    expect(canAddKidOrTeen('free', 2)).toBe(false);
    expect(canAddKidOrTeen('plus', 2)).toBe(true);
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
    const sharing = readFileSync(
      join(__dirname, '../../../supabase/migrations/20261227120000_free_sharing.sql'),
      'utf8',
    );
    expect(sharing).toContain(`set max_adults = ${PLANS.free.limits.maxAdults} where plan in ('free', 'plus', 'pro')`);
    expect(sharing).toContain(`set max_kids_teens = ${PLANS.free.limits.maxKidsTeens} where plan = 'free'`);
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

  it('says what stays free and what needs a plan, from the comparison', () => {
    expect(staysFree()).toEqual(expect.arrayContaining(['Calendar and timeline', 'Shared shopping list', `Jobs and clients: ${PLANS.free.limits.maxJobs}`]));
    expect(staysFree()).toEqual(expect.arrayContaining(['Adults sharing the household: 4', 'Kids and teens: 2']));
    expect(needsPlan()).toEqual(expect.arrayContaining(['Income estimate (Plus)', 'Warning when plans clash (Pro)']));
    expect(needsPlan().join()).not.toMatch(/Calendar and timeline|Morning brief/);
  });

  it('reads promo codes however they are typed', () => {
    expect(normalisePromoCode(' kin-abcd-2345 ')).toBe('KINABCD2345');
    expect(isPromoCodeShape('kin abcd 2345')).toBe(true);
    expect(isPromoCodeShape('KIN-ABC')).toBe(false);
  });
});

describe('plans page', () => {
  it('offers to subscribe when nothing is paid for', () => {
    expect(planAction('free', null)).toEqual({ kind: 'current', label: 'Your current plan' });
    expect(planAction('plus', null)).toEqual({ kind: 'subscribe', label: 'Subscribe to Plus' });
  });

  it('offers to change once a plan is paid for, down to Free too', () => {
    expect(planAction('plus', 'plus').kind).toBe('current');
    expect(planAction('family', 'plus')).toEqual({ kind: 'change', label: 'Change to Family' });
    expect(planAction('free', 'plus')).toEqual({ kind: 'change', label: 'Change to Free' });
  });

  it('says which plan someone has and why', () => {
    const base = { subscribed: null, offerOn: false, promoOn: false };
    expect(planStatus({ ...base, effective: 'free' })).toEqual({ plan: 'free', note: null });
    expect(planStatus({ ...base, effective: 'pro', offerOn: true })).toEqual({ plan: 'pro', note: 'free launch offer' });
    expect(planStatus({ ...base, effective: 'pro', promoOn: true })).toEqual({ plan: 'pro', note: 'promo code' });
    expect(planStatus({ ...base, effective: 'pro' })).toEqual({ plan: 'pro', note: 'through a Family plan' });
    // The server reports the Family owner's features as Pro.
    expect(planStatus({ ...base, effective: 'pro', subscribed: 'family' })).toEqual({ plan: 'family', note: null });
    expect(planStatus({ ...base, effective: 'pro', subscribed: 'plus', offerOn: true })).toEqual({
      plan: 'pro',
      note: 'free launch offer',
    });
  });

  it('compares the same limits the app enforces', () => {
    const row = (label: string) => PLAN_COMPARISON.find((r) => r.label === label)?.values;
    expect(row('Jobs and clients')).toEqual({ free: '1', plus: '5', pro: 'No limit', family: 'No limit' });
    expect(row('Adults sharing the household')).toEqual({ free: '4', plus: '4', pro: '4', family: 'No limit' });
    expect(row('Kids and teens')).toEqual({ free: '2', plus: '6', pro: 'No limit', family: 'No limit' });
    expect(row('All dependents and pets')).toEqual({ free: '3', plus: '6', pro: 'No limit', family: 'No limit' });
    expect(row('Income estimate')).toEqual({ free: false, plus: true, pro: true, family: true });
  });
});

describe('the price cards', () => {
  it('shows the figure, and what a year works out to', () => {
    expect(priceFigure('pro', 'AUD', 'month')).toBe('A$7.99');
    expect(priceFigure('pro', 'USD', 'year')).toBe('US$44.99');
    expect(monthlyEquivalent('pro', 'AUD')).toBe('A$6.25 a month');
    // Never rounded down: 24.99 / 12 is 2.0825.
    expect(monthlyEquivalent('plus', 'AUD')).toBe('A$2.09 a month');
    expect(monthlyEquivalent('free', 'AUD')).toBeNull();
  });
});

describe('perPersonPrice', () => {
  it('splits Family across six people, rounded up to the cent', () => {
    expect(perPersonPrice('family', 'AUD')).toBe('A$1.67 a person a month');
    expect(perPersonPrice('family', 'USD')).toBe('US$1.34 a person a month');
    expect(perPersonPrice('family', 'AUD', 'year')).toBe('A$15.00 a person a year');
  });
  it('is null for plans that cover one person', () => {
    expect(perPersonPrice('pro', 'AUD')).toBeNull();
    expect(perPersonPrice('free', 'USD')).toBeNull();
  });
});
