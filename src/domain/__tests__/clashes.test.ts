import { clashLines, findClashes } from '../clashes';
import type { TimelineItem } from '../timeline';

const at = (h: number, m = 0) => new Date(2026, 11, 28, h, m);
const item = (key: string, partial: Partial<TimelineItem>): TimelineItem => ({
  key,
  kind: 'event',
  title: key,
  start: at(12),
  end: at(16),
  allDay: false,
  memberIds: ['sam'],
  colour: '#000',
  ...partial,
});
const titles = (items: TimelineItem[]) => items.map((i) => i.title);

describe('clashes', () => {
  it('finds plans that overlap, not ones that only touch', () => {
    const items = [item('shift', { kind: 'work' }), item('after', { start: at(17), end: at(18) }), item('before', { start: at(9), end: at(11) })];
    expect(titles(findClashes({ start: at(15), end: at(17) }, ['sam'], items))).toEqual(['shift']);
    expect(findClashes({ start: at(16), end: at(17) }, ['sam'], items)).toEqual([]);
  });

  it('looks only at the people on the plan, and at events for the whole household', () => {
    const items = [item('hers', { memberIds: ['priya'] }), item('household', { memberIds: [] })];
    expect(titles(findClashes({ start: at(13), end: at(14) }, ['sam'], items))).toEqual(['household']);
    expect(titles(findClashes({ start: at(13), end: at(14) }, ['sam', 'priya'], items))).toEqual(['hers', 'household']);
  });

  it('counts a plan without an end as the moment it starts', () => {
    const items = [item('pick up', { start: at(13), end: null })];
    expect(titles(findClashes({ start: at(13), end: null }, ['sam'], items))).toEqual(['pick up']);
    expect(titles(findClashes({ start: at(12), end: at(14) }, ['sam'], items))).toEqual(['pick up']);
    expect(findClashes({ start: at(13, 30), end: null }, ['sam'], items)).toEqual([]);
  });

  it('leaves out all-day plans, tasks, routines, time off and the plan itself', () => {
    const items = [
      item('birthday', { kind: 'birthday', allDay: true, end: null }),
      item('task', { kind: 'task' }),
      item('routine', { kind: 'routine' }),
      item('off', { kind: 'off' }),
      item('itself', { eventId: 'e1' }),
    ];
    expect(findClashes({ start: at(13), end: at(14) }, ['sam'], items, (i) => i.eventId === 'e1')).toEqual([]);
  });

  it('writes up to three lines and how many more', () => {
    const five = Array.from({ length: 5 }, (_, i) => item(`plan ${i + 1}`, {}));
    expect(clashLines(five)).toEqual(['plan 1, 12:00 pm to 4:00 pm', 'plan 2, 12:00 pm to 4:00 pm', 'plan 3, 12:00 pm to 4:00 pm', 'And 2 more']);
  });
});
