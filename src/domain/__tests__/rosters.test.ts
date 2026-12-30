import { dayRanges, sharedDaysOff, whoIsOff } from '../daysOff';
import { toDateText } from '../eventInput';
import { draftToRegularShift, describeRegularShift, newRegularShiftDraft, regularDays, regularEntry, regularShiftToDraft, validateRegularShift } from '../regularShifts';
import { clashingShifts, describeCycle, nextRosterDay, nextRoundStart, ROSTER_PRESETS, rosterDayOn } from '../rosters';
import { shiftKindAt, shiftsAfterSaving } from '../rosterPreview';
import type { Job, WorkEntry } from '../work';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const job = { id: 'j1', kind: 'employer' } as Job;
const draft = { ...newRegularShiftDraft(d(2026, 12, 28), job), repeats: 'roster' as const, cycle: 'DDNNOOOO' };

describe('rotating rosters', () => {
  it('repeat from day 1, across months and daylight saving', () => {
    const shift = draftToRegularShift(draft, job);
    expect(regularDays(shift, d(2026, 12, 1), d(2027, 1, 8)).map(toDateText)).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08',
    ]);
    // 160 days is 20 rounds, past the end of daylight saving on 4 April.
    expect(rosterDayOn('DDNNOOOO', d(2026, 12, 28), d(2027, 6, 6))).toBe('D');
    expect(rosterDayOn('DDNNOOOO', d(2026, 12, 28), d(2027, 6, 5))).toBe('O');
  });

  it('use the times of each kind of shift', () => {
    const shift = draftToRegularShift(draft, job);
    expect(new Date(regularEntry(shift, d(2026, 12, 29)).startsAt)).toEqual(new Date(2026, 11, 29, 7));
    const night = regularEntry(shift, d(2026, 12, 30));
    expect([new Date(night.startsAt), new Date(night.endsAt)]).toEqual([new Date(2026, 11, 30, 19), new Date(2026, 11, 31, 7)]);
  });

  it('come back into the form as they were saved', () => {
    const nights = draftToRegularShift({ ...draft, cycle: 'NNOO', times: { ...draft.times, N: { start: '22:00', end: '06:00' } } }, job);
    expect(nights).toMatchObject({ startTime: '22:00', endTime: '06:00', everyWeeks: 1, roster: { cycle: 'NNOO', times: { N: { start: '22:00' } } } });
    const back = regularShiftToDraft({ ...nights, id: 'r', memberId: 'm', skipped: [] });
    expect(draftToRegularShift(back, job)).toEqual(nights);
    expect(draftToRegularShift({ ...back, repeats: 'weekly', days: [1] }, job).roster).toBeNull();
  });

  it('are described in words', () => {
    expect(ROSTER_PRESETS.map((p) => p.label)).toEqual([
      '4 on, 4 off', '2 days, 2 nights, 4 off', '4 days, 4 off, 4 nights, 4 off', '7 on, 7 off', '8 on, 6 off', '14 on, 7 off', '2, 2, 3 rotation',
    ]);
    expect(describeCycle('DDOODDDOODDOOO')).toBe('14-day roster');
    expect(describeCycle('DAO')).toBe('1 day, 1 afternoon, 1 off');
    expect(describeRegularShift(draftToRegularShift({ ...draft, cycle: 'DDDDOOOO' }, job))).toBe('4 on, 4 off, 7:00 am to 7:00 pm');
  });

  it('know when the next round starts', () => {
    expect(nextRoundStart('DDOO', d(2026, 12, 28), d(2026, 12, 20))).toEqual(d(2026, 12, 28));
    expect(nextRoundStart('DDOO', d(2026, 12, 28), d(2027, 1, 1))).toEqual(d(2027, 1, 1));
    expect(nextRoundStart('DDOO', d(2026, 12, 28), d(2027, 1, 2))).toEqual(d(2027, 1, 5));
  });

  it('check the form', () => {
    expect(validateRegularShift(draft)).toEqual({});
    expect(validateRegularShift({ ...draft, cycle: '' }).cycle).toMatch(/Pick a pattern/);
    expect(validateRegularShift({ ...draft, cycle: 'OOO' }).cycle).toMatch(/at least one day/);
    expect(validateRegularShift({ ...draft, times: { ...draft.times, N: { start: '', end: '07:00' } } }).times).toMatch(/Pick a start/);
    expect(validateRegularShift({ ...draft, breakMinutes: '720' }).breakMinutes).toMatch(/shorter/);
    // The last night runs into the first day when there are no days off between.
    expect(clashingShifts('DN', { D: { start: '06:00', end: '18:00' }, N: { start: '19:00', end: '07:00' } })).toEqual(['N', 'D']);
    expect(validateRegularShift({ ...draft, cycle: 'NDO', times: { ...draft.times, D: { start: '06:00', end: '18:00' } } }).times).toBe(
      'Your night shift ends after the next day’s day shift starts.',
    );
    expect([nextRosterDay('O'), nextRosterDay('N')]).toEqual(['D', 'O']);
  });
});

describe('the preview of a roster', () => {
  const input = draftToRegularShift(draft, job); // two days, two nights and four off from Mon 28 Dec
  const now = d(2026, 12, 28);
  const saved = (day: Date, partial: Partial<WorkEntry> = {}): WorkEntry => ({
    ...regularEntry(input, day), id: toDateText(day), memberId: 'm', regularShiftId: 'r', regularOn: toDateText(day), edited: false, off: null, ...partial,
  });
  const base = { input, memberId: 'm', skipped: [], own: [], from: now, days: 16, now, offOn: () => null };
  const starts = (list: WorkEntry[]) => list.map((w) => toDateText(new Date(w.startsAt)));

  it('is the pattern, for a new one', () => {
    expect(starts(shiftsAfterSaving(base))).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08',
    ]);
  });

  it('leaves deleted shifts out and keeps the times of changed ones', () => {
    const short = new Date(2026, 11, 29, 12).toISOString();
    const own = [saved(now), saved(d(2026, 12, 29), { edited: true, endsAt: short }), saved(d(2026, 12, 31))];
    const list = shiftsAfterSaving({ ...base, shiftId: 'r', skipped: ['2026-12-30'], own, days: 8 });
    expect(starts(list)).toEqual(['2026-12-28', '2026-12-29', '2026-12-31']);
    expect(list[1].endsAt).toBe(short);
    // One moved to another day isn't added again on its old one.
    const moved = saved(d(2026, 12, 29), { edited: true, startsAt: new Date(2027, 0, 2, 9).toISOString(), endsAt: short.replace('2026-12-29', '2027-01-02') });
    expect(starts(shiftsAfterSaving({ ...base, shiftId: 'r', own: [moved], days: 8 }))).toEqual(['2026-12-28', '2026-12-30', '2026-12-31', '2027-01-02']);
  });

  it('drops changed shifts after a new last day, as saving does', () => {
    const own = [saved(d(2027, 1, 5), { edited: true })];
    expect(starts(shiftsAfterSaving({ ...base, shiftId: 'r', own, input: { ...input, endsOn: '2026-12-29' } }))).toEqual(['2026-12-28', '2026-12-29']);
  });

  it('uses work already logged at that job instead of adding it twice', () => {
    const logged = saved(d(2026, 12, 28), { regularShiftId: null, regularOn: null, id: 'mine' });
    expect(shiftsAfterSaving({ ...base, own: [logged], days: 2 }).map((w) => w.id)).toEqual(['mine', 'new:2026-12-29']);
  });

  it('keeps last night’s shift, so the morning it ends isn’t a day off', () => {
    // Seen on Fri 1 Jan at 9 am, after the night of 31 December.
    const [from, morning] = [d(2027, 1, 1), new Date(2027, 0, 1, 9)];
    const own = [saved(d(2026, 12, 30)), saved(d(2026, 12, 31))];
    const list = shiftsAfterSaving({ ...base, shiftId: 'r', own, from, now: morning });
    expect(starts(list).slice(0, 2)).toEqual(['2026-12-31', '2027-01-05']);
    expect(dayRanges(sharedDaysOff(list, from, 4).days)).toEqual(['Sat 2 Jan to Mon 4 Jan']);
  });

  it('adds last night’s shift when saving fills in days before today', () => {
    // Seen on Thu 31 Dec: the night of 30 December ends this morning, and the nights before are over.
    const seen = { ...base, from: d(2026, 12, 31), now: new Date(2026, 11, 31, 9), days: 3 };
    expect(starts(shiftsAfterSaving(seen))).toEqual(['2026-12-30', '2026-12-31']);
    const change = { ...seen, shiftId: 'r' };
    expect(starts(shiftsAfterSaving({ ...change, savedStartsOn: '2026-12-29' }))).toEqual(['2026-12-30', '2026-12-31']);
    expect(starts(shiftsAfterSaving({ ...change, savedStartsOn: '2026-12-28' }))).toEqual(['2026-12-31']);
    expect(starts(shiftsAfterSaving({ ...change, savedStartsOn: '2026-12-29', skipped: ['2026-12-30'] }))).toEqual(['2026-12-31']);
  });

  it('names a shift that isn’t on the pattern by its start', () => {
    expect([6, 14, 22, 1].map((h) => shiftKindAt(new Date(2026, 11, 28, h)))).toEqual(['D', 'A', 'N', 'N']);
  });
});

describe('days off together', () => {
  const work = (memberId: string, day: Date, from = 9, hours = 8) => ({
    memberId,
    startsAt: new Date(day.getFullYear(), day.getMonth(), day.getDate(), from).toISOString(),
    endsAt: new Date(day.getFullYear(), day.getMonth(), day.getDate(), from + hours).toISOString(),
  });
  const mon = d(2026, 12, 28);

  it('are free for everyone, and a night shift takes the next morning too', () => {
    const sam = [work('sam', mon), work('sam', d(2026, 12, 30), 22), work('sam', d(2027, 1, 8))];
    const priya = [work('priya', d(2026, 12, 29)), work('priya', d(2027, 1, 6))];
    const { memberIds, days } = sharedDaysOff([...sam, ...priya], mon, 28);
    expect(memberIds).toEqual(['sam', 'priya']);
    // Nothing after Priya's last known shift on 6 January.
    expect(dayRanges(days)).toEqual(['Fri 1 Jan to Tue 5 Jan']);
  });

  it('leave out someone whose shifts aren’t known, and a shift ending at midnight keeps the next day free', () => {
    const sam = [work('sam', mon, 16, 8), work('sam', d(2027, 1, 5))];
    const { memberIds, days } = sharedDaysOff([...sam, work('leo', mon)], mon, 28);
    expect(memberIds).toEqual(['sam']);
    expect(dayRanges(days)).toEqual(['Tue 29 Dec to Mon 4 Jan']);
    expect(sharedDaysOff([], mon, 28)).toEqual({ memberIds: [], days: [] });
  });

  it('are said in a sentence', () => {
    expect(whoIsOff(['You', 'Priya'])).toBe('You and Priya are both off');
    expect(whoIsOff(['Sam', 'Priya', 'Leo'])).toBe('Sam, Priya and Leo are all off');
    expect(whoIsOff(['Priya'])).toBe('Priya is off');
  });
});
