import { changedMessage, changedParts } from '../editing';
import { EVENT_PARTS, eventToDraft } from '../eventInput';
import type { CalendarEvent } from '../timeline';

const event: CalendarEvent = {
  id: 'e1',
  householdId: 'h1',
  title: 'Dinner',
  type: 'event',
  startsAt: '2026-12-25T07:00:00.000Z',
  endsAt: '2026-12-25T09:00:00.000Z',
  allDay: false,
  repeatRule: null,
  memberIds: [],
  remindDaysBefore: 0,
  updatedAt: '1',
};
const changes = (now: Partial<CalendarEvent>) => changedParts(eventToDraft(event), eventToDraft({ ...event, ...now }), EVENT_PARTS);

describe('what someone else changed', () => {
  it('names each part once', () => {
    const changed = changes({ title: 'Lunch', startsAt: '2026-12-25T02:00:00.000Z', endsAt: '2026-12-25T04:00:00.000Z' });
    expect(changed).toEqual(['title', 'time']);
    expect(changedMessage(changed)).toBe('Someone else changed the title and time while you had this open, so yours wasn’t saved.');
  });

  it('is nothing when only the way it is written differs', () => {
    expect(changes({ updatedAt: '2', startsAt: '2026-12-25T07:00:00+00:00' })).toEqual([]);
  });
});
