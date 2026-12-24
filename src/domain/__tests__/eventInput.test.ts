import { draftToEvent, endsNextDay, eventToDraft, moveEnd, newEventDraft, validateEventDraft, type EventDraft } from '../eventInput';

const base: EventDraft = {
  ...newEventDraft(new Date(2026, 11, 24)),
  title: 'Football',
  startTime: '16:30',
  endTime: '17:30',
};

describe('event form', () => {
  it('starts birthdays as yearly, all-day, with a week-ahead reminder', () => {
    const draft = newEventDraft(new Date(2026, 11, 24), 'birthday');
    expect(draft).toMatchObject({ allDay: true, repeat: 'yearly', remindDaysBefore: 7, date: '2026-12-24' });
  });

  it('checks the title, date and times', () => {
    expect(validateEventDraft(base)).toEqual({});
    expect(validateEventDraft({ ...base, title: ' ' }).title).toBeDefined();
    expect(validateEventDraft({ ...base, date: '24/12/2026' }).date).toBeDefined();
    expect(validateEventDraft({ ...base, startTime: '4:30pm' }).startTime).toBeDefined();
    expect(validateEventDraft({ ...base, endTime: '16:00' }).endTime).toMatch(/after/);
    expect(validateEventDraft({ ...base, allDay: true, startTime: 'x' })).toEqual({});
  });

  it('turns a weekly draft into an event on that weekday and back again', () => {
    const event = draftToEvent({ ...base, repeat: 'weekly', memberIds: ['leo'] });
    expect(event.repeatRule).toBe('FREQ=WEEKLY;BYDAY=TH'); // 24 Dec 2026 is a Thursday
    expect(new Date(event.startsAt).getHours()).toBe(16);
    expect(new Date(event.endsAt!).getMinutes()).toBe(30);
    const draft = eventToDraft({ ...event, id: 'e1', householdId: 'h1' });
    expect(draft).toMatchObject({ date: '2026-12-24', startTime: '16:30', endTime: '17:30', repeat: 'weekly', memberIds: ['leo'] });
  });

  it('lets an event run past midnight', () => {
    const overnight = { ...base, startTime: '20:00', endTime: '02:00' };
    expect(validateEventDraft(overnight)).toEqual({});
    const event = draftToEvent(overnight);
    expect(new Date(event.endsAt!)).toEqual(new Date(2026, 11, 25, 2, 0));
    expect(eventToDraft({ ...event, id: 'e1', householdId: 'h1' })).toMatchObject({ date: '2026-12-24', startTime: '20:00', endTime: '02:00' });
    expect(validateEventDraft({ ...base, startTime: '20:00', endTime: '20:00' }).endTime).toBeDefined();
  });

  it('stores all-day events on their date with no end', () => {
    const event = draftToEvent({ ...base, allDay: true });
    expect(event.startsAt).toBe(`${base.date}T00:00:00.000Z`);
    expect(eventToDraft({ ...event, id: 'e1', householdId: 'h1' }).date).toBe(base.date);
    expect(event.endsAt).toBeNull();
    expect(event.repeatRule).toBeNull();
  });

  it('moves the end with the start, so the plan stays as long as it was', () => {
    expect(moveEnd('09:00', '18:00', '10:00')).toBe('19:00');
    expect(moveEnd('09:00', '14:00', '10:30')).toBe('15:30');
    expect(moveEnd('09:00', '23:30', '10:00')).toBe('00:30');
    expect(moveEnd('22:00', '20:00', '01:00')).toBe('23:00');
  });

  it('leaves the end alone while a time is missing', () => {
    expect(moveEnd('09:00', '18:00', '')).toBe('');
    expect(moveEnd('09:00', '', '10:00')).toBe('10:00');
  });

  it('knows when a plan ends the next day', () => {
    expect(endsNextDay('22:00', '01:00')).toBe(true);
    expect(endsNextDay('09:00', '10:00')).toBe(false);
    expect(endsNextDay('09:00', '')).toBe(false);
  });
});
