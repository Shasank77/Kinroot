import {
  adultsAwayDuring,
  busyTimes,
  canEase,
  easierVersion,
  findWorkoutGaps,
  freeTimes,
  helpingTimes,
  muteDuringSleep,
  nextSleep,
  sleepWindows,
  weekProgress,
  type Interval,
  type Workout,
} from '../health';
import type { TimelineItem } from '../timeline';
import { draftToWorkout, newWorkoutDraft, validateWorkoutDraft, workoutToDraft } from '../workoutInput';

const at = (day: number, h: number, m = 0) => new Date(2027, 1, day, h, m); // Feb 2027; the 1st is a Monday
const span = (day: number, from: number, to: number): Interval => ({ start: at(day, from), end: at(day, to) });
const item = (o: Partial<TimelineItem>): TimelineItem => ({
  key: 'k', kind: 'event', title: 'x', start: at(1, 9), end: at(1, 10), allDay: false, memberIds: [], colour: '#000000', ...o,
});
const none = { busy: [], sleep: [], workouts: [], energyToday: null };
const workout = (o: Partial<Workout> = {}): Workout => ({
  id: 'x', memberId: 'me', title: 'Run', startsAt: at(1, 17).toISOString(), endsAt: at(1, 18).toISOString(), doneAt: null, ...o,
});
const hm = (d: Date) => `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

describe('busy times', () => {
  it('counts my plans, ones I help with and whole-household events, not others’ or all-day ones', () => {
    const items = [
      item({ key: 'mine', memberIds: ['me'] }),
      item({ key: 'help', kind: 'activity', memberIds: ['kid'], helperId: 'me' }),
      item({ key: 'all' }),
      item({ key: 'theirs', memberIds: ['other'] }),
      item({ key: 'allday', allDay: true, memberIds: ['me'] }),
    ];
    expect(busyTimes(items, 'me')).toHaveLength(3);
  });

  it('gives plans with no end half an hour, and timed steps I help with 15 minutes', () => {
    expect(busyTimes([item({ end: null, memberIds: ['me'] })], 'me')[0].end).toEqual(at(1, 9, 30));
    const steps = [
      { atTime: '07:30', helperMemberId: 'me' },
      { atTime: null, helperMemberId: 'me' },
      { atTime: '08:00', helperMemberId: 'other' },
    ];
    expect(helpingTimes(at(1, 0), steps, 'me')).toEqual([{ start: at(1, 7, 30), end: at(1, 7, 45) }]);
  });

  it('finds free time around overlapping and nested plans', () => {
    const free = freeTimes(at(1, 6), at(1, 21), [span(1, 9, 17), span(1, 10, 11), span(1, 16, 18)]);
    expect(free).toEqual([span(1, 6, 9), span(1, 18, 21)]);
  });
});

describe('workout gaps', () => {
  it('fits a gap between two shifts, with time to get between them', () => {
    const [gap] = findWorkoutGaps(at(1, 0), at(1, 0), 1, { ...none, busy: [span(1, 5, 11), span(1, 12, 21)] });
    expect([hm(gap.start), gap.minutes]).toEqual(['1 11:15', 30]);
  });

  it('skips gaps under 20 minutes and caps long ones at 45', () => {
    expect(findWorkoutGaps(at(1, 0), at(1, 0), 1, { ...none, busy: [span(1, 5, 12), { start: at(1, 12, 45), end: at(1, 21) }] })).toEqual([]);
    const [gap] = findWorkoutGaps(at(1, 0), at(1, 0), 1, none);
    expect([hm(gap.start), gap.minutes]).toEqual(['1 7:00', 45]);
  });

  it('starts at least 10 minutes from now, on a round 5 minutes, and never late at night', () => {
    expect(hm(findWorkoutGaps(at(1, 14, 3), at(1, 0), 1, none)[0].start)).toBe('1 14:15');
    expect(findWorkoutGaps(at(1, 20, 45), at(1, 0), 1, none)).toEqual([]);
  });

  it('keeps out of sleep after a night shift, and skips days with a workout', () => {
    const [gap] = findWorkoutGaps(at(2, 7), at(2, 0), 1, { ...none, busy: [{ start: at(1, 22), end: at(2, 6) }], sleep: [span(2, 7, 15)] });
    expect(hm(gap.start)).toBe('2 15:00');
    expect(findWorkoutGaps(at(1, 0), at(1, 0), 2, { ...none, workouts: [workout()] }).map((g) => hm(g.start))).toEqual(['2 7:00']);
  });

  it('suggests a short walk today when energy is low, and a full workout tomorrow', () => {
    const gaps = findWorkoutGaps(at(1, 8), at(1, 0), 2, { ...none, energyToday: 'low' });
    expect(gaps.map((g) => [g.minutes, g.title])).toEqual([[15, 'Easy walk or stretch'], [45, 'Workout']]);
  });

  it('points out when every other adult is at work and there are kids', () => {
    const people = [
      { id: 'me', name: 'Sam', kind: 'adult' },
      { id: 'p', name: 'Priya', kind: 'adult' },
      { id: 'k', name: 'Mia', kind: 'kid' },
    ];
    const work = [item({ kind: 'work', memberIds: ['p'], start: at(1, 9), end: at(1, 15) })];
    expect(adultsAwayDuring(span(1, 10, 11), work, people, 'me')).toEqual(['Priya']);
    expect(adultsAwayDuring(span(1, 16, 17), work, people, 'me')).toBeNull();
    expect(adultsAwayDuring(span(1, 10, 11), work, people.slice(0, 2), 'me')).toBeNull();
  });
});

describe('workouts', () => {
  it('counts what is done this week', () => {
    expect(weekProgress([])).toBe('Nothing planned yet');
    expect(weekProgress([workout({ doneAt: 'x' }), workout({ doneAt: 'x' }), workout()])).toBe('2 of 3 done');
  });

  it('eases a planned workout today to 15 minutes, once', () => {
    expect(canEase(workout(), at(1, 9))).toBe(true);
    expect(canEase(workout(), at(2, 9))).toBe(false);
    expect(canEase(workout({ doneAt: 'x' }), at(1, 9))).toBe(false);
    const eased = easierVersion(workout());
    expect(eased.endsAt).toBe(at(1, 17, 15).toISOString());
    expect(canEase(workout(eased), at(1, 9))).toBe(false);
  });

  it('starts a new one at 7 am, or the next full hour when that has gone by', () => {
    expect(newWorkoutDraft(at(1, 5)).startTime).toBe('7:00 am');
    expect(newWorkoutDraft(at(1, 17, 30)).startTime).toBe('6:00 pm');
  });

  it('checks the form and keeps when it was first ticked', () => {
    expect(Object.keys(validateWorkoutDraft({ title: ' ', date: 'soon', startTime: '25', minutes: '2', done: false }))).toHaveLength(4);
    const draft = { ...newWorkoutDraft(at(1, 0)), title: 'Walk', startTime: '6.30 pm', done: true };
    expect(validateWorkoutDraft(draft)).toEqual({});
    const input = draftToWorkout(draft, 'before', at(3, 0));
    expect(input).toEqual({ title: 'Walk', startsAt: at(1, 18, 30).toISOString(), endsAt: at(1, 19).toISOString(), doneAt: 'before' });
    expect(workoutToDraft({ ...workout(), ...input })).toMatchObject({ startTime: '6:30 pm', minutes: '30', done: true });
  });
});

describe('sleep windows', () => {
  const usual = { bedtime: '22:30', sleepMinutes: 480 };
  const one = (work: Interval[], settings = usual) => {
    const [w] = sleepWindows(at(1, 0), 1, work, settings);
    return [hm(w.start), hm(w.end), w.aroundWork, w.short];
  };

  it('keeps the usual bedtime when work is not in the way', () => {
    expect(one([span(1, 9, 17), span(2, 9, 17)])).toEqual(['1 22:30', '2 6:30', false, false]);
    expect(one([], { bedtime: '00:30', sleepMinutes: 420 })).toEqual(['2 0:30', '2 7:30', false, false]);
  });

  it('moves earlier before an early shift and into the day after a night shift', () => {
    expect(one([span(2, 5, 13)])).toEqual(['1 20:00', '2 4:00', true, false]);
    expect(one([{ start: at(1, 22), end: at(2, 6) }])).toEqual(['2 7:00', '2 15:00', true, false]);
  });

  it('takes the longest stretch between a late and an early shift, and says it is short', () => {
    expect(one([span(1, 14, 23), span(2, 6, 18)])).toEqual(['2 0:00', '2 5:00', true, true]);
  });

  it('never overlaps from one night to the next', () => {
    const nights = [1, 2, 3].map((d) => ({ start: at(d, 21), end: at(d + 1, 7) }));
    const windows = sleepWindows(at(1, 0), 6, nights, usual);
    windows.slice(1).forEach((w, i) => expect(w.start.getTime()).toBeGreaterThanOrEqual(windows[i].end.getTime()));
    expect(nextSleep(windows, at(2, 9))).toBe(windows[0]);
    expect(nextSleep(windows, at(2, 17))).toBe(windows[1]);
  });

  it('holds the morning brief until waking and drops the evening one', () => {
    const sleep = [span(2, 7, 15), span(3, 17, 23)];
    const planned = [
      { identifier: 'kinroot-brief-morning-1', at: at(1, 6) },
      { identifier: 'kinroot-brief-morning-2', at: at(2, 8) },
      { identifier: 'kinroot-brief-evening-3', at: at(3, 20) },
    ];
    expect(muteDuringSleep(planned, sleep).map((p) => hm(p.at))).toEqual(['1 6:00', '2 15:00']);
  });
});
