import type { Job } from '../work';
import {
  EMPTY_RATES,
  formatMoney,
  ratesToRules,
  rulesToRates,
  validateRates,
  jobDraftToInput,
  newJobDraft,
  newWorkDraft,
  parseMoney,
  validateJobDraft,
  validateWorkDraft,
  workDraftToInput,
  workToDraft,
} from '../workInput';

const job: Job = {
  id: 'j2',
  householdId: 'h1',
  memberId: 'm1',
  name: 'Harbour St bathroom',
  kind: 'client',
  payType: 'fixed_per_job',
  baseRate: 320,
  currency: 'AUD',
  payCycle: 'monthly',
  payCycleAnchor: null,
  colour: '#F59E0B',
};

describe('job form', () => {
  it('checks the name, rate and pay period date', () => {
    expect(validateJobDraft({ ...newJobDraft('#0F766E'), name: 'Cafe', baseRate: '29.50' })).toEqual({});
    const errors = validateJobDraft({ ...newJobDraft('#0F766E'), baseRate: 'lots', payCycleAnchor: 'Monday' });
    expect(Object.keys(errors).sort()).toEqual(['baseRate', 'name', 'payCycleAnchor']);
  });

  it('turns the draft into a job', () => {
    expect(jobDraftToInput({ ...newJobDraft('#0F766E'), name: ' Cafe ', baseRate: '$29.50' })).toMatchObject({
      name: 'Cafe',
      baseRate: 29.5,
      payCycleAnchor: null,
      currency: 'AUD',
    });
  });
});

describe('work entry form', () => {
  const day = new Date(2026, 11, 24);

  it('fills the job price in for fixed-price client work', () => {
    expect(newWorkDraft(day, job)).toMatchObject({ jobId: 'j2', kind: 'client_hours', fixedAmount: '320' });
  });

  it('checks times, breaks and amounts', () => {
    const draft = newWorkDraft(day, job);
    expect(validateWorkDraft(draft)).toEqual({});
    expect(validateWorkDraft({ ...draft, jobId: '' }).jobId).toBeDefined();
    expect(validateWorkDraft({ ...draft, startTime: '7am' }).startTime).toBeDefined();
    expect(validateWorkDraft({ ...draft, breakMinutes: '-5' }).breakMinutes).toBeDefined();
    expect(validateWorkDraft({ ...draft, breakMinutes: '480' }).breakMinutes).toMatch(/shorter/);
    expect(validateWorkDraft({ ...draft, breakMinutes: '479' })).toEqual({});
    expect(validateWorkDraft({ ...draft, startTime: '22:00', endTime: '06:00', breakMinutes: '30' })).toEqual({});
    expect(validateWorkDraft({ ...draft, fixedAmount: 'free' }).fixedAmount).toBeDefined();
  });

  it('treats an end before the start as the next day, and round-trips', () => {
    const input = workDraftToInput({ ...newWorkDraft(day, job), startTime: '22:00', endTime: '06:00', breakMinutes: '30', done: true });
    expect(new Date(input.endsAt).getDate()).toBe(25);
    expect(input.status).toBe('done');
    const back = workToDraft({ ...input, id: 'w9', memberId: 'm1' });
    expect(back).toMatchObject({ date: '2026-12-24', startTime: '22:00', endTime: '06:00', breakMinutes: '30', done: true });
  });
});

describe('money', () => {
  it('reads and writes amounts', () => {
    expect(parseMoney('A$1,250.5')).toBe(1250.5);
    expect(parseMoney('12.345')).toBeNull();
    expect(formatMoney(320)).toBe('A$320');
    expect(formatMoney(29.5)).toBe('A$29.50');
    expect(formatMoney(1234567.5, 'USD')).toBe('US$1,234,567.50');
  });
});

describe('extra rates', () => {
  it('checks and converts multipliers, and round-trips', () => {
    expect(validateRates({ ...EMPTY_RATES, saturday: 'double' }).saturday).toBeDefined();
    expect(validateRates({ ...EMPTY_RATES, night: '1.15', nightStart: '10pm' }).nightStart).toBeDefined();
    const rules = ratesToRules({ ...EMPTY_RATES, saturday: '1.25', sunday: '1.5x', night: '1.15', overtime: '1.5', overtimeAfter: '7.6' });
    expect(rules.map((r) => [r.kind, r.multiplier])).toEqual([
      ['saturday', 1.25],
      ['sunday', 1.5],
      ['night', 1.15],
      ['overtime', 1.5],
    ]);
    expect(rulesToRates(rules)).toMatchObject({ saturday: '1.25', sunday: '1.5', night: '1.15', overtimeAfter: '7.6', publicHoliday: '' });
  });
});
