import { buildTimeline, filterByMember, formatClock, formatDayLabel, formatDayRange, formatLongDate, groupByDay, type CalendarEvent } from '../timeline';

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
      "Mia's birthday (3)",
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
