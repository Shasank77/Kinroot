import { buildBrief } from '../brief';
import { nextUp } from '../nextUp';
import { estimateEntries, isPaidLeave } from '../pay';
import { groupByDay } from '../timeline';
import { describeTimeOffDates, draftToTimeOff, moveFirstDay, newTimeOffDraft, timeOffToItems, validateTimeOff, type FamilyTimeOff } from '../timeOff';
import type { Job, WorkEntry } from '../work';

const d = (m: number, day: number, h = 0) => new Date(2026, m - 1, day, h);
const people = [{ id: 'sam', name: 'Sam', colour: '#0F766E' }];
const bali: FamilyTimeOff = { id: 'o1', memberId: 'sam', kind: 'holiday', title: 'Bali', startsOn: '2026-12-22', endsOn: '2026-12-24' };

const job: Job = {
  id: 'j', householdId: 'h', memberId: 'sam', name: 'Clinic', kind: 'employer', workType: null, payType: 'hourly', baseRate: 40,
  currency: 'AUD', payCycle: 'weekly', payCycleAnchor: null, colour: '#0F766E',
};
const entry = (id: string, off: WorkEntry['off'], partial: Partial<WorkEntry> = {}): WorkEntry => ({
  id, jobId: 'j', memberId: 'sam', kind: 'shift', startsAt: d(12, 27, 9).toISOString(), endsAt: d(12, 27, 17).toISOString(),
  breakMinutes: 60, fixedAmount: null, status: 'planned', notes: null, off, ...partial,
});

describe('time off', () => {
  it('shows on each of its days, the last included', () => {
    const items = timeOffToItems([bali], people, d(12, 21), d(12, 28));
    expect(items[0]).toMatchObject({ title: 'Sam is on holiday: Bali', allDay: true, colour: '#0F766E' });
    expect(groupByDay(items, d(12, 21), 7).map((day) => day.items.length)).toEqual([0, 1, 1, 1, 0, 0, 0]);
    expect(timeOffToItems([bali], people, d(12, 25), d(12, 26))).toEqual([]);
    expect(timeOffToItems([{ ...bali, kind: 'day_off', title: null }], people, d(12, 24), d(12, 25))[0].title).toBe('Sam is off work');
  });

  it('pays leave at the base rate, without Sunday rates, and only from an employer', () => {
    const rules = new Map([['j', [{ kind: 'sunday' as const, multiplier: 2, fixedRate: null }]]]);
    const pay = (off: WorkEntry['off'], of: Partial<Job> = {}) => estimateEntries([entry('a', off)], [{ ...job, ...of }], rules, new Set())[0].amount;
    expect(pay(null)).toBe(560);
    expect(pay('paid')).toBe(280);
    expect(pay('unpaid')).toBe(0);
    expect(pay('paid', { payType: 'day_rate', baseRate: 300 })).toBe(300);
    expect(pay('paid', { kind: 'client' })).toBe(0);
  });

  it('leaves the shift out of the countdown', () => {
    const later = entry('b', null, { startsAt: d(12, 28, 9).toISOString(), endsAt: d(12, 28, 17).toISOString() });
    const { next } = nextUp(d(12, 26), { meId: 'sam', work: [entry('a', 'paid'), later], jobs: [job], items: [] });
    expect(next?.workId).toBe('b');
  });

  it('is in the person’s own brief, and only in the list for others', () => {
    const items = timeOffToItems([bali], people, d(12, 23), d(12, 24));
    const base = { tier: 'free' as const, names: new Map(), day: d(12, 23), items, routines: [], tasks: [], myWork: [], jobs: [], upcoming: [], shoppingToBuy: 0 };
    expect(buildBrief({ ...base, meId: 'sam' }).sections).toEqual([{ heading: 'Your plans', lines: ['All day: Sam is on holiday: Bali'] }]);
    expect(buildBrief({ ...base, meId: 'priya' }).sections).toEqual([]);
  });

  it('checks the form', () => {
    const draft = newTimeOffDraft(d(12, 24));
    expect(validateTimeOff(draft, true).paid).toMatch(/Pick one/);
    expect(validateTimeOff(draft, false)).toEqual({});
    expect(validateTimeOff({ ...draft, endsOn: '2026-12-23' }, false).endsOn).toMatch(/on or after/);
    expect(moveFirstDay(draft, '2026-12-28').endsOn).toBe('2026-12-28');
    expect(moveFirstDay({ ...draft, endsOn: '2026-12-31' }, '2026-12-28').endsOn).toBe('2026-12-31');
    expect(draftToTimeOff({ ...draft, title: ' ', paid: true }, false)).toMatchObject({ title: null, paid: false });
    expect(describeTimeOffDates(bali, d(12, 1))).toBe('Tue 22 Dec to Thu 24 Dec (3 days)');
  });
});

it('counts time off as paid only where an employer pays for it', () => {
  expect(isPaidLeave(entry('e', 'paid'), job)).toBe(true);
  expect(isPaidLeave(entry('e', 'unpaid'), job)).toBe(false);
  expect(isPaidLeave(entry('e', 'paid'), { ...job, kind: 'client' })).toBe(false);
});
