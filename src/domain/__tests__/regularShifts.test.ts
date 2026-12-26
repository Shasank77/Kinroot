import { toDateText } from '../eventInput';
import {
  describeRegularShift,
  draftToRegularShift,
  newRegularShiftDraft,
  regularDays,
  regularEntry,
  regularShiftNotes,
  validateRegularShift,
  type RegularShiftInput,
} from '../regularShifts';
import { copyEntriesForward, summariseHours, type Job, type WorkEntry } from '../work';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const shift = (partial: Partial<RegularShiftInput> = {}): RegularShiftInput => ({
  jobId: 'j1',
  kind: 'shift',
  daysOfWeek: [1, 3],
  everyWeeks: 1,
  startsOn: '2026-12-23', // a Wednesday
  endsOn: null,
  startTime: '09:00',
  endTime: '17:00',
  breakMinutes: 30,
  publicHolidays: 'work',
  roster: null,
  ...partial,
});
const days = (s: RegularShiftInput, from: Date, to: Date) => regularDays(s, from, to).map(toDateText);

describe('regular shifts', () => {
  it('are on the chosen days, from the first day to the last', () => {
    expect(days(shift(), d(2026, 12, 1), d(2027, 1, 6))).toEqual(['2026-12-23', '2026-12-28', '2026-12-30', '2027-01-04', '2027-01-06']);
    expect(days(shift({ endsOn: '2026-12-28' }), d(2026, 12, 1), d(2027, 1, 6))).toEqual(['2026-12-23', '2026-12-28']);
  });

  it('count every second week from the week they start, across daylight saving', () => {
    const sundays = shift({ daysOfWeek: [0], everyWeeks: 2, startsOn: '2027-03-22' });
    // The week of Monday 22 March ends on Sunday 28 March.
    expect(days(sundays, d(2027, 3, 1), d(2027, 4, 30))).toEqual(['2027-03-28', '2027-04-11', '2027-04-25']);
  });

  it('make planned work entries, and nights end the next day', () => {
    const entry = regularEntry(shift({ startTime: '22:00', endTime: '06:00' }), d(2026, 12, 31));
    expect(entry).toMatchObject({ jobId: 'j1', status: 'planned', breakMinutes: 30 });
    expect(new Date(entry.endsAt)).toEqual(new Date(2027, 0, 1, 6));
  });

  it('are described in words', () => {
    expect(describeRegularShift(shift({ daysOfWeek: [1, 2, 3, 4, 5] }))).toBe('Weekdays, 9:00 am to 5:00 pm');
    const saved = { ...shift({ everyWeeks: 2, startsOn: '2026-12-28', endsOn: '2027-03-26' }), id: 'r', memberId: 'm', skipped: [] };
    expect(regularShiftNotes(saved, d(2026, 12, 23))).toBe('Every 2 weeks · from Mon 28 Dec · until Fri 26 Mar');
    expect(regularShiftNotes({ ...saved, everyWeeks: 1, endsOn: null }, d(2026, 12, 30))).toBeNull();
  });

  it('check the form', () => {
    const draft = newRegularShiftDraft(d(2026, 12, 23), undefined);
    expect(Object.keys(validateRegularShift(draft))).toEqual(['jobId', 'days']);
    const good = { ...draft, jobId: 'j1', days: [3, 1] };
    expect(validateRegularShift(good)).toEqual({});
    expect(validateRegularShift({ ...good, endsOn: '2026-12-01' }).endsOn).toMatch(/on or after/);
    expect(validateRegularShift({ ...good, startTime: '22:00', endTime: '02:00', breakMinutes: '240' }).breakMinutes).toMatch(/shorter/);
    expect(draftToRegularShift(good, { kind: 'employer' } as Job).daysOfWeek).toEqual([1, 3]);
    expect(draftToRegularShift({ ...good, publicHolidays: 'paid' }, { kind: 'client', workType: null } as Job).publicHolidays).toBe('unpaid');
  });

  it('aren’t copied from last week, and days off have no hours', () => {
    const entry = (id: string, partial: Partial<WorkEntry>): WorkEntry => ({ ...regularEntry(shift(), d(2026, 12, 23)), id, memberId: 'm', ...partial });
    const entries = [entry('a', {}), entry('b', { regularShiftId: 'r' }), entry('c', { off: 'paid' })];
    expect(copyEntriesForward(entries, [])).toHaveLength(1);
    expect(summariseHours(entries, d(2026, 12, 23), d(2026, 12, 24)).totalHours).toBe(15);
  });
});
