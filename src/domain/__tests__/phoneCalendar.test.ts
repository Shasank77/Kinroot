import { parsePhoneSettings, phoneEventsToItems } from '../phoneCalendar';

describe('phone calendar', () => {
  it('reads saved settings safely', () => {
    expect(parsePhoneSettings(null)).toEqual({ enabled: false, calendarIds: [] });
    expect(parsePhoneSettings('not json')).toEqual({ enabled: false, calendarIds: [] });
    expect(parsePhoneSettings('{"enabled":true,"calendarIds":["a",3,"b"]}')).toEqual({ enabled: true, calendarIds: ['a', 'b'] });
  });

  it('turns phone events into timeline items for me', () => {
    const items = phoneEventsToItems(
      [
        { id: 'e1', calendarId: 'work', title: 'Team stand-up', start: new Date(2026, 11, 24, 9), end: new Date(2026, 11, 24, 9, 15), allDay: false },
        { id: 'e2', calendarId: 'gone', title: '  ', start: new Date(2026, 11, 24), end: new Date(2026, 11, 25), allDay: true },
      ],
      [{ id: 'work', title: 'Work (Google)', colour: '#2563EB', account: 'sam@example.com' }],
      'sam',
      '#0F766E',
    );
    expect(items[0]).toMatchObject({ kind: 'phone', title: 'Team stand-up', memberIds: ['sam'], colour: '#2563EB', source: 'Work (Google)' });
    expect(items[1]).toMatchObject({ title: 'Busy', allDay: true, end: null, colour: '#0F766E', source: 'Phone calendar' });
  });
});
