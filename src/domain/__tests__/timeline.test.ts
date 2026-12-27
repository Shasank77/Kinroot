import { buildTimeline, filterByMember, formatClock, eventStart, formatDay, formatDayInSentence, formatDayLabel, formatDayRange, formatLongDate, groupByDay, isOn, isOver, nowLineAt, planProgress, planTime, stillToCome, timeOnDay, type CalendarEvent, type TimelineItem } from '../timeline';

const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min);
const iso = (date: Date) => date.toISOString();

const members = [
  { id: 'sam', name: 'Sam', colour: '#0F766E', birthday: null },
  { id: 'mia', name: 'Mia', colour: '#F59E0B', birthday: '2023-12-24' },
];

function event(partial: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: 'e1',
    householdId: 'h1',
    title: 'Event',
    type: 'event',
    startsAt: iso(d(2026, 12, 24, 9)),
    endsAt: iso(d(2026, 12, 24, 10)),
    allDay: false,
    repeatRule: null,
    memberIds: [],
    remindDaysBefore: 7,
    ...partial,
  };
}

describe('household timeline', () => {
  const from = d(2026, 12, 24);
  const to = d(2026, 12, 25);

  it('merges events, work and birthdays in time order with all-day items first', () => {
    const items = buildTimeline(from, to, {
      members,
      events: [
        event({ id: 'swim', title: 'Swimming', startsAt: iso(d(2026, 12, 24, 16)), endsAt: null, memberIds: ['mia'] }),
        event({ id: 'drop', title: 'Daycare drop-off', startsAt: iso(d(2026, 12, 24, 8, 30)), endsAt: null, memberIds: ['mia'] }),
      ],
      busy: [{ memberId: 'sam', startsAt: iso(d(2026, 12, 24, 12)), endsAt: iso(d(2026, 12, 24, 16)), colour: '#0F766E' }],
    });
    expect(items.map((i) => i.title)).toEqual([
      "Mia’s birthday (3)",
      'Daycare drop-off',
      'Sam at work',
      'Swimming',
    ]);
    expect(items[1].colour).toBe('#F59E0B');
  });

  it('expands repeating events and filters by person', () => {
    const items = buildTimeline(d(2026, 12, 21), d(2026, 12, 28), {
      members,
      busy: [],
      events: [
        event({ id: 'fb', title: 'Football', startsAt: iso(d(2026, 12, 1, 16, 30)), endsAt: iso(d(2026, 12, 1, 17, 30)), repeatRule: 'FREQ=WEEKLY;BYDAY=TU,TH', memberIds: ['sam'] }),
      ],
    });
    const football = items.filter((i) => i.title === 'Football');
    expect(football.map((i) => i.start.getDate())).toEqual([22, 24]);
    expect(football[0].end?.getHours()).toBe(17);
    expect(filterByMember(items, 'mia').map((i) => i.kind)).toEqual(['birthday']);
    expect(filterByMember(items, null)).toHaveLength(items.length);
  });

  it('keeps events for the whole household when one person is picked', () => {
    const items = buildTimeline(from, to, {
      members,
      busy: [{ memberId: 'sam', startsAt: iso(d(2026, 12, 24, 12)), endsAt: iso(d(2026, 12, 24, 16)), colour: '#0F766E' }],
      events: [event({ id: 'all', title: 'Christmas Eve dinner' }), event({ id: 'sams', title: 'Dentist', memberIds: ['sam'] })],
    });
    expect(filterByMember(items, 'mia').map((i) => i.title)).toEqual(['Mia’s birthday (3)', 'Christmas Eve dinner']);
  });

  it('groups a week into days', () => {
    const items = buildTimeline(d(2026, 12, 21), d(2026, 12, 28), {
      members,
      busy: [],
      events: [event({ title: 'Christmas lunch', startsAt: iso(d(2026, 12, 25)), endsAt: null, allDay: true })],
    });
    const days = groupByDay(items, d(2026, 12, 21), 7);
    expect(days).toHaveLength(7);
    expect(days[3].items.map((i) => i.kind)).toEqual(['birthday']);
    expect(days[4].items.map((i) => i.title)).toEqual(['Christmas lunch']);
    expect(days[5].items).toEqual([]);
  });

  it('formats clock times and day labels', () => {
    expect(formatClock(d(2026, 12, 24, 0, 5))).toBe('12:05 am');
    expect(formatClock(d(2026, 12, 24, 16, 30))).toBe('4:30 pm');
    const today = d(2026, 12, 23);
    expect(formatDayLabel(d(2026, 12, 23, 15), today)).toBe('Today');
    expect(formatDayLabel(d(2026, 12, 24), today)).toBe('Tomorrow');
    expect(formatDayLabel(d(2026, 12, 26), today)).toBe('Sat 26 Dec');
  });
});

describe('kids activities on the timeline', () => {
  it('shows the activity with its helper, for both of them', () => {
    const items = buildTimeline(d(2026, 12, 21), d(2026, 12, 28), {
      members,
      events: [],
      busy: [],
      activities: [
        {
          id: 'a1',
          householdId: 'h1',
          memberId: 'mia',
          title: 'Swimming',
          place: 'Pool',
          startsAt: iso(d(2026, 12, 2, 16)),
          endsAt: iso(d(2026, 12, 2, 16, 45)),
          repeatRule: 'FREQ=WEEKLY;BYDAY=WE',
          helperMemberId: 'sam',
          notes: null,
        },
      ],
    });
    const swim = items.filter((i) => i.kind === 'activity');
    expect(swim).toHaveLength(1);
    expect(swim[0]).toMatchObject({ title: 'Mia: Swimming', helperId: 'sam', colour: '#F59E0B' });
    expect(filterByMember(items, 'sam').some((i) => i.kind === 'activity')).toBe(true);
  });
});

test('dates for the week title and the date fields', () => {
  expect(formatDayRange(new Date(2026, 11, 21), new Date(2026, 11, 27))).toBe('21 to 27 Dec');
  expect(formatDayRange(new Date(2026, 11, 28), new Date(2027, 0, 3))).toBe('28 Dec to 3 Jan');
  expect(formatLongDate(new Date(2026, 11, 24))).toBe('Thu 24 Dec 2026');
});

describe('all-day events', () => {
  it('keep their date in every time zone, whichever way they were saved', () => {
    const day = d(2026, 12, 26);
    // Saved as midnight UTC, and as midnight in Auckland, Sydney, Kathmandu, New York and Honolulu.
    for (const startsAt of [
      '2026-12-26T00:00:00Z',
      '2026-12-25T11:00:00Z',
      '2026-12-25T13:00:00Z',
      '2026-12-25T18:15:00Z',
      '2026-12-26T05:00:00Z',
      '2026-12-26T10:00:00Z',
    ]) {
      expect(eventStart({ startsAt, allDay: true })).toEqual(day);
    }
  });

  it('leave the start of timed events alone', () => {
    expect(eventStart({ startsAt: '2026-12-25T13:00:00Z', allDay: false })).toEqual(new Date('2026-12-25T13:00:00Z'));
  });
});

describe('timeOnDay', () => {
  const camp = { start: d(2026, 12, 31, 18), end: d(2027, 1, 1, 9), allDay: false };

  it('shows when an overnight plan ends on its second day', () => {
    expect(timeOnDay(camp, d(2026, 12, 31))).toEqual({ time: '6:00 pm', detail: 'until 9:00 am Fri' });
    expect(timeOnDay(camp, d(2027, 1, 1))).toEqual({ time: 'Until 9:00 am', detail: 'since 6:00 pm Thu' });
  });

  it('shows a day in the middle as all day', () => {
    expect(timeOnDay({ ...camp, end: d(2027, 1, 2, 9) }, d(2027, 1, 1))).toEqual({ time: 'All day', detail: 'since 6:00 pm Thu' });
  });

  it('keeps plans within the day as they were', () => {
    expect(timeOnDay({ start: d(2026, 12, 31, 9), end: d(2026, 12, 31, 10), allDay: false }, d(2026, 12, 31))).toEqual({
      time: '9:00 am',
      detail: 'until 10:00 am',
    });
    expect(timeOnDay({ start: d(2026, 12, 31, 20), end: d(2027, 1, 1), allDay: false }, d(2026, 12, 31)).detail).toBe('until 12:00 am');
  });
});

describe('day names', () => {
  it('keeps plain dates for weeks and pay periods, and small letters inside a sentence', () => {
    const today = new Date(2026, 11, 26);
    expect(formatDay(today)).toBe('Sat 26 Dec');
    expect(formatDayInSentence(new Date(2026, 11, 27), today)).toBe('tomorrow');
    expect(formatDayInSentence(new Date(2026, 11, 29), today)).toBe('Tue 29 Dec');
  });
});

describe('the Now line', () => {
  const now = new Date(2026, 11, 23, 13, 0);
  const at = (hour: number, end: number | null = null, patch: object = {}) =>
    ({ kind: 'event' as const, start: new Date(2026, 11, 23, hour), end: end === null ? null : new Date(2026, 11, 23, end), allDay: false, ...patch });

  it('goes above the next thing to start, only today', () => {
    const items = [at(0, null, { allDay: true }), at(9, 10), at(12, 15), at(18)];
    expect(nowLineAt(items, now, now)).toBe(3);
    expect(nowLineAt(items.slice(0, 3), now, now)).toBe(3);
    expect(nowLineAt(items.slice(0, 1), now, now)).toBeNull();
    expect(nowLineAt(items, new Date(2026, 11, 24), now)).toBeNull();
  });

  it('dims what has finished, never a task still to do', () => {
    expect([at(9, 10), at(9), at(12, 15), at(18), at(9, null, { kind: 'task' }), at(9, null, { kind: 'task', done: true }), at(0, null, { allDay: true })].map((i) => isOver(i, now))).toEqual([true, true, false, false, false, true, false]);
  });
});

describe('plans beside the date', () => {
  const day = new Date(2026, 11, 23);
  const item = (key: string, patch: Partial<TimelineItem>): TimelineItem => ({
    key, kind: 'event', title: key, start: new Date(2026, 11, 23, 9), end: null, allDay: false, memberIds: ['sam'], colour: '#64748B', ...patch,
  });

  test('the time in full', () => {
    const plain = (i: TimelineItem) => planTime(i, day).replace(/\u00a0/g, ' ');
    expect(plain(item('a', { end: new Date(2026, 11, 23, 11) }))).toBe('9:00 am to 11:00 am');
    expect(plain(item('b', {}))).toBe('9:00 am');
    expect(plain(item('c', { kind: 'work', start: new Date(2026, 11, 22, 22), end: new Date(2026, 11, 23, 6) }))).toBe('Until 6:00 am, since 10:00 pm Tue');
    expect(plain(item('d', { kind: 'task', allDay: true }))).toBe('Any time');
    expect(plain(item('e', { allDay: true }))).toBe('All day');
  });

  test('only the person’s own, still to come, with timed ones first', () => {
    const items = [
      item('any time', { kind: 'task', allDay: true, start: day }),
      item('routine', { kind: 'routine' }),
      item('over', { start: new Date(2026, 11, 23, 7), end: new Date(2026, 11, 23, 8) }),
      item('later', { start: new Date(2026, 11, 23, 18) }),
      item('theirs', { memberIds: ['priya'] }),
      item('everyone', { memberIds: [], start: new Date(2026, 11, 23, 10) }),
      item('ticked', { kind: 'task', done: true }),
    ];
    expect(stillToCome(items, 'sam', new Date(2026, 11, 23, 8, 30)).map((i) => i.key)).toEqual(['everyone', 'later', 'any time']);
  });
});

describe('how far a plan is', () => {
  const day = new Date(2026, 11, 23);
  const now = new Date(2026, 11, 23, 12);
  const plan = (start: Date, end: Date | null, patch: Partial<TimelineItem> = {}) => ({ kind: 'event' as const, start, end, allDay: false, ...patch });
  const h = (hour: number) => new Date(2026, 11, 23, hour);

  test('its length and how much has passed', () => {
    expect(planProgress(plan(h(11), h(15)), day, now)).toEqual({ minutes: 240, passed: 0.25 });
    expect(planProgress(plan(h(13), h(14)), day, now)).toEqual({ minutes: 60, passed: 0 });
    expect(planProgress(plan(h(9), h(10)), day, now)).toEqual({ minutes: 60, passed: 1 });
    expect(planProgress(plan(h(9), null), day, now)).toEqual({ minutes: 0, passed: 1 });
    expect(planProgress(plan(h(9), null, { kind: 'task' }), day, now)).toEqual({ minutes: 0, passed: 0 });
    expect(planProgress(plan(day, null, { allDay: true }), day, now)).toEqual({ minutes: 0, passed: 0 });
  });

  test('a night shift counts only the part on this day', () => {
    const night = plan(new Date(2026, 11, 22, 22), h(6));
    expect(planProgress(night, day, h(3))).toEqual({ minutes: 360, passed: 0.5 });
    expect(planProgress(night, new Date(2026, 11, 22), h(3))).toEqual({ minutes: 120, passed: 1 });
  });

  test('on now', () => {
    expect([plan(h(11), h(13)), plan(h(12), h(13)), plan(h(11), h(12)), plan(h(11), null), plan(day, null, { allDay: true })].map((p) => isOn(p, now))).toEqual([true, true, false, false, false]);
  });
});
