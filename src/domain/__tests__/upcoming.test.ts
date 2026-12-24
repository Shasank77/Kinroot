import { countdown, upcoming } from '../upcoming';

const today = new Date(2026, 11, 23);

describe('upcoming birthdays and yearly events', () => {
  it('lists birthdays and yearly events with countdowns and reminders', () => {
    const items = upcoming(
      [
        { id: 'mia', name: 'Mia', colour: '#F59E0B', birthday: '2023-12-28' },
        { id: 'sam', name: 'Sam', colour: '#0F766E', birthday: '1990-03-01' },
      ],
      [
        {
          id: 'anniv',
          householdId: 'h',
          title: 'Wedding anniversary',
          type: 'event',
          startsAt: new Date(2015, 0, 10).toISOString(),
          endsAt: null,
          allDay: true,
          repeatRule: 'FREQ=YEARLY',
          memberIds: [],
          remindDaysBefore: 7,
        },
        {
          id: 'once',
          householdId: 'h',
          title: 'Dentist',
          type: 'event',
          startsAt: new Date(2026, 11, 24, 9).toISOString(),
          endsAt: null,
          allDay: false,
          repeatRule: null,
          memberIds: [],
          remindDaysBefore: 1,
        },
      ],
      today,
    );
    expect(items.map((i) => [i.title, i.daysAway, i.remindNow, i.age])).toEqual([
      ["Mia’s birthday", 5, true, 3],
      ['Wedding anniversary', 18, false, undefined],
    ]);
  });

  it('words the countdown', () => {
    expect(countdown(0)).toBe('Today');
    expect(countdown(1)).toBe('Tomorrow');
    expect(countdown(5)).toBe('In 5 days');
    expect(countdown(21)).toBe('In 3 weeks');
  });
});
