import type { Job } from '../work';
import {
  amountText,
  EMPTY_RATES,
  formatMoney,
  ratesToRules,
  rulesToRates,
  validateRates,
  chooseJob,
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
  workType: null,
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

describe('rideshare, delivery and freelance jobs', () => {
  const blank = newJobDraft('#0F766E');

  it('saves them as self-employed work', () => {
    for (const choice of ['rideshare', 'delivery', 'freelance'] as const) {
      expect(jobDraftToInput({ ...chooseJob(blank, choice), name: 'Mine' })).toMatchObject({ kind: 'client', workType: choice });
    }
    expect(chooseJob(chooseJob(blank, 'freelance'), 'employer')).toMatchObject({ kind: 'employer', workType: null });
  });

  it('starts app work with pay that differs each time, and no rate', () => {
    const draft = chooseJob({ ...blank, name: 'Uber', baseRate: '29.5' }, 'rideshare');
    expect(draft.payType).toBe('fixed_per_job');
    expect(validateJobDraft({ ...draft, baseRate: 'lots' })).toEqual({});
    expect(jobDraftToInput(draft).baseRate).toBe(0);
    // The typed rate is still there for someone who picked the wrong kind.
    expect(chooseJob(draft, 'employer')).toMatchObject({ payType: 'hourly', baseRate: '29.5' });
  });

  it('keeps a pay type the person chose', () => {
    const hourly = { ...chooseJob(blank, 'delivery'), payType: 'hourly' as const, baseRate: '25' };
    expect(chooseJob(hourly, 'rideshare').payType).toBe('hourly');
    expect(jobDraftToInput(hourly).baseRate).toBe(25);
    expect(chooseJob({ ...blank, payType: 'day_rate' }, 'freelance').payType).toBe('day_rate');
  });

  it('logs app work as a shift with no amount until it is entered', () => {
    const uber: Job = { ...job, workType: 'rideshare', baseRate: 0 };
    expect(newWorkDraft(new Date(2026, 11, 24), uber)).toMatchObject({ kind: 'shift', fixedAmount: '' });
    expect(newWorkDraft(new Date(2026, 11, 24), { ...job, workType: 'freelance' })).toMatchObject({ kind: 'client_hours', fixedAmount: '320' });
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

  it('adds afternoon loading only when it is switched on, starting at 15%', () => {
    expect(ratesToRules(EMPTY_RATES)).toEqual([]);
    const on = { ...EMPTY_RATES, afternoonOn: true };
    const rules = ratesToRules(on);
    expect(rules).toEqual([{ kind: 'afternoon', multiplier: 1.15, fixedRate: null, shiftEndsAfter: '18:00', shiftEndsBy: '00:00' }]);
    expect(rulesToRates(rules)).toEqual(on);
    expect(validateRates({ ...on, afternoon: '' }).afternoon).toBeDefined();
    expect(validateRates({ ...on, afternoonBy: '18:00' }).afternoonBy).toBeDefined();
    expect(validateRates({ ...EMPTY_RATES, afternoon: '' })).toEqual({});
  });
});

it('starts an amount field with its cents, or none when it is whole', () => {
  expect([143.5, 30, 12.75].map(amountText)).toEqual(['143.50', '30', '12.75']);
});
