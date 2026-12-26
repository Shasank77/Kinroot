import type { Activity, Routine } from '../family';
import { searchPlans, type SearchData } from '../search';
import type { ShoppingItem } from '../shopping';
import type { FamilyTask } from '../tasks';
import type { CalendarEvent } from '../timeline';

const now = new Date(2026, 11, 23, 13, 0);
const event = (id: string, title: string, start: Date, patch: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id, householdId: 'h', title, type: 'event', startsAt: start.toISOString(), endsAt: null, allDay: false, repeatRule: null, memberIds: [], remindDaysBefore: 0, ...patch,
});
const data: SearchData = {
  events: [
    event('old', 'Dentist', new Date(2026, 10, 2, 9)),
    event('new', 'Dentist check', new Date(2027, 0, 5, 9), { memberIds: ['mia'] }),
    event('weekly', 'Café', new Date(2026, 0, 5, 9), { repeatRule: 'FREQ=WEEKLY;BYDAY=MO' }),
  ],
  activities: [{ id: 'a', memberId: 'mia', helperMemberId: null, title: 'Swimming', place: 'Pool', notes: null, startsAt: new Date(2026, 11, 24, 16).toISOString(), endsAt: null, repeatRule: null } as unknown as Activity],
  tasks: [{ id: 't', householdId: 'h', title: 'Ring the dentist', notes: null, dueOn: null, dueTime: null, memberIds: ['sam'], createdBy: null, doneAt: null, doneBy: null } as FamilyTask],
  routines: [{ id: 'r', name: 'Bedtime', memberId: 'mia', items: [{ id: 'i', title: 'Brush teeth' }] } as unknown as Routine],
  shopping: [{ id: 's', name: 'Milk', checkedAt: '2026-12-23' } as ShoppingItem],
  birthdays: [{ id: 'mia', name: 'Mia', birthday: '2023-12-31' }, { id: 'sam', name: 'Sam', birthday: null }],
  people: [{ id: 'mia', name: 'Mia' }, { id: 'sam', name: 'Sam' }],
};
const keys = (query: string) => searchPlans(query, data, now).map((p) => p.key);

describe('search', () => {
  it('puts what is to come first and what is over last', () => {
    expect(keys('dentist')).toEqual(['event:new', 'task:t', 'event:old']);
  });
  it('finds by person, place and step, with every word', () => {
    expect(keys('mia').sort()).toEqual(['activity:a', 'birthday:mia', 'event:new', 'routine:r']);
    expect(keys('mia pool')).toEqual(['activity:a']);
    expect(keys('teeth')).toEqual(['routine:r']);
  });
  it('ignores accents and gives the next time of what repeats', () => {
    expect(searchPlans('cafe', data, now)).toMatchObject([{ id: 'weekly', over: false, when: new Date(2026, 11, 28, 9) }]);
  });
  it('finds birthdays by name, with the next date', () => {
    expect(searchPlans('birthday', data, now)).toMatchObject([{ title: 'Mia’s birthday', when: new Date(2026, 11, 31), over: false }]);
  });
  it('shows ticked shopping as over, and nothing without words', () => {
    expect(searchPlans('MILK', data, now)[0].over).toBe(true);
    expect(keys('  ')).toEqual([]);
  });
});
