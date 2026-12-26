import type { Activity, Routine } from '../family';
import { withFamilyPlans } from '../familyPlans';
import { addDays } from '../recurrence';
import type { FamilyTask } from '../tasks';
import { buildTimeline, filterByMember, groupByDay, type CalendarEvent } from '../timeline';

// Wednesday 23 December 2026, in the week from Monday 21.
const today = new Date(2026, 11, 23);
const monday = new Date(2026, 11, 21);
const at = (day: number, h: number) => new Date(2026, 11, day, h).toISOString();

const people = [
  { id: 'me', name: 'Sam', colour: '#0F766E', birthday: null },
  { id: 'mia', name: 'Mia', colour: '#F59E0B', birthday: null },
  { id: 'leo', name: 'Leo', colour: '#0EA5E9', birthday: null },
];

/** Who something is given to: me, someone else, several people, or nobody. */
const WHO = { mine: ['me'], hers: ['mia'], ours: ['me', 'mia'], nobodys: [] as string[] };

const task = (partial: Partial<FamilyTask>): FamilyTask => ({
  id: 't',
  householdId: 'h',
  title: 'Task',
  notes: null,
  dueOn: '2026-12-24',
  dueTime: null,
  memberIds: ['me'],
  createdBy: 'me',
  doneAt: null,
  doneBy: null,
  ...partial,
});

const event = (id: string, memberIds: string[]): CalendarEvent => ({
  id,
  householdId: 'h',
  title: id,
  type: 'event',
  startsAt: at(24, 9),
  endsAt: at(24, 10),
  allDay: false,
  repeatRule: null,
  memberIds,
  remindDaysBefore: 0,
});

const activity = (id: string, memberId: string, helperMemberId: string | null): Activity => ({
  id,
  householdId: 'h',
  memberId,
  title: id,
  place: null,
  startsAt: at(24, 16),
  endsAt: null,
  repeatRule: 'FREQ=WEEKLY;BYDAY=TH',
  helperMemberId,
  notes: null,
});

const routine = (partial: Partial<Routine>): Routine => ({
  id: 'r',
  householdId: 'h',
  memberId: 'mia',
  name: 'Morning',
  daysOfWeek: [4],
  active: true,
  items: [{ id: 's', atTime: '07:00', title: 'Breakfast', helperMemberId: null }],
  ...partial,
});

function plans(from: Date, days: number, data: { events?: CalendarEvent[]; activities?: Activity[]; tasks?: FamilyTask[]; routines?: Routine[] }, person: string | null = null) {
  const items = buildTimeline(from, addDays(from, days), { events: data.events ?? [], activities: data.activities, busy: [], members: people });
  const all = withFamilyPlans(items, { tasks: data.tasks ?? [], routines: data.routines ?? [], people }, { from, days, today });
  return groupByDay(filterByMember(all, person), from, days);
}

describe('family plans on Today', () => {
  const everything = {
    events: Object.entries(WHO).map(([who, ids]) => event(`event ${who}`, ids)),
    activities: [activity('activity mine', 'me', null), activity('activity hers', 'mia', null), activity('activity helped', 'mia', 'me')],
    tasks: Object.entries(WHO).filter(([, ids]) => ids.length).map(([who, ids]) => task({ id: who, title: `task ${who}`, memberIds: ids })),
    routines: [routine({ id: 'r1', memberId: 'me' }), routine({ id: 'r2' }), routine({ id: 'r3', name: 'Night', items: [{ id: 's3', atTime: '19:00', title: 'Bath', helperMemberId: 'me' }] })],
  };

  test('Week shows every kind for everyone, the same as each Day', () => {
    const week = plans(monday, 7, everything);
    expect(week[3].items).toHaveLength(4 + 3 + 3 + 3);
    week.forEach((day) => {
      expect(day.items.map((i) => i.key)).toEqual(plans(day.date, 1, everything)[0].items.map((i) => i.key));
    });
  });

  test('picking a person keeps what they are on, help with, or the whole household does', () => {
    expect(plans(monday, 7, everything, 'me')[3].items.map((i) => i.title).sort()).toEqual([
      'Mia: Night',
      'Mia: activity helped',
      'Sam: Morning',
      'Sam: activity mine',
      'event mine',
      'event nobodys',
      'event ours',
      'task mine',
      'task ours',
    ]);
    expect(plans(monday, 7, everything, 'leo')[3].items.map((i) => i.title)).toEqual(['event nobodys']);
  });

  test('tasks sit on the day they are due, at their time', () => {
    const [, , , thursday] = plans(monday, 7, { tasks: [task({ dueTime: '17:00' })] });
    expect(thursday.items[0]).toMatchObject({ allDay: false, taskId: 't', colour: '#0F766E' });
    expect(thursday.items[0].start.getHours()).toBe(17);
  });

  test('late tasks and ones with no date are never lost, and show once', () => {
    const tasks = [
      task({ id: 'anytime', dueOn: null }),
      task({ id: 'monday', dueOn: '2026-12-21' }),
      task({ id: 'older', dueOn: '2026-12-10', dueTime: '09:00' }),
    ];
    const shown = (from: Date, days: number) => plans(from, days, { tasks }).map((d) => d.items.map((i) => `${i.taskId}${i.late ? ' late' : ''}`).sort());
    expect(shown(monday, 7)).toEqual([['monday late'], [], ['anytime', 'older late'], [], [], [], []]);
    expect(shown(today, 1)).toEqual([['anytime', 'monday late', 'older late']]);
    expect(shown(addDays(today, 1), 1)).toEqual([[]]);
    expect(shown(addDays(monday, 7), 7).flat()).toEqual([]);
  });

  test('finished tasks stay on their day, and undated ones go', () => {
    const doneAt = at(22, 12);
    const week = plans(monday, 7, { tasks: [task({ id: 'a', dueOn: '2026-12-21', doneAt }), task({ id: 'b', dueOn: null, doneAt })] });
    expect(week.flatMap((d) => d.items)).toHaveLength(1);
    expect(week[0].items[0]).toMatchObject({ done: true });
    expect(week[0].items[0].late).toBeUndefined();
  });

  test('a routine takes one line on each day it runs, not when switched off', () => {
    const daily = routine({ daysOfWeek: [0, 1, 2, 3, 4, 5, 6] });
    expect(plans(monday, 7, { routines: [daily] }).map((d) => d.items.length)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(plans(monday, 7, { routines: [{ ...daily, active: false }] }).flatMap((d) => d.items)).toEqual([]);
  });
});

test('a task with no date that was ticked today stays under today, ticked, and is gone the day after', () => {
  const ticked = task({ dueOn: null, doneAt: at(23, 8) });
  const late = task({ id: 'late', dueOn: '2026-12-20', doneAt: at(23, 9) });
  const show = (day: Date) =>
    withFamilyPlans([], { tasks: [ticked, late], routines: [], people }, { from: day, days: 1, today: day }).map((i) => [i.taskId, i.done]);
  expect(show(today)).toEqual([
    ['t', true],
    ['late', true],
  ]);
  expect(show(addDays(today, 1))).toEqual([]);
});
