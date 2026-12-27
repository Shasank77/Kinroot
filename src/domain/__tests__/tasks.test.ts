import { ACCESS_PRESETS } from '../access';
import {
  assignableMembers,
  canEditTask,
  canMakePrivate,
  canTickTask,
  countOverdue,
  describeDue,
  draftToTask,
  newTaskDraft,
  noSignInNote,
  sortTasks,
  tasksForBrief,
  tasksToday,
  taskNotice,
  taskToDraft,
  validateTaskDraft,
  withPrivate,
  withTaskText,
  type FamilyTask,
} from '../tasks';

const now = new Date(2026, 11, 23, 13, 0);
const task = (patch: Partial<FamilyTask> = {}): FamilyTask => ({
  id: 't1',
  householdId: 'h',
  title: 'Pick up the cake',
  notes: null,
  dueOn: '2026-12-23',
  dueTime: null,
  memberIds: ['wife', 'daughter'],
  createdBy: 'me',
  doneAt: null,
  doneBy: null,
  ...patch,
});

describe('who can do what', () => {
  it('lets editors change any task and others only their own', () => {
    expect(canEditTask(task(), { id: 'me', permissions: ACCESS_PRESETS.full })).toBe(true);
    expect(canEditTask(task(), { id: 'wife', permissions: ACCESS_PRESETS.family })).toBe(false);
    expect(canEditTask(task({ createdBy: 'wife', memberIds: ['wife'] }), { id: 'wife', permissions: ACCESS_PRESETS.family })).toBe(true);
  });

  it('lets each assigned person tick, at any access level', () => {
    expect(canTickTask(task(), { id: 'daughter', permissions: ACCESS_PRESETS.own })).toBe(true);
    expect(canTickTask(task(), { id: 'uncle', permissions: ACCESS_PRESETS.family })).toBe(false);
  });

  it('keeps a private task to the person who made it', () => {
    expect(canMakePrivate(null, { id: 'me' })).toBe(true);
    expect(canMakePrivate(task(), { id: 'me' })).toBe(true);
    expect(canMakePrivate(task(), { id: 'wife' })).toBe(false);
    const draft = withPrivate(newTaskDraft(['wife', 'daughter']), true, 'me');
    expect(draftToTask({ ...draft, title: 'CV' }, now)).toMatchObject({ isPrivate: true, memberIds: ['me'] });
    expect(taskToDraft(task({ isPrivate: true }), now).isPrivate).toBe(true);
    expect(withPrivate(draft, false, 'me')).toMatchObject({ isPrivate: false, memberIds: ['me'] });
  });

  it('leaves pets out, and says who has no sign-in', () => {
    expect(assignableMembers([{ kind: 'kid' as const }, { kind: 'pet' as const }])).toEqual([{ kind: 'kid' }]);
    const members = [
      { id: 'a', name: 'Mia', userId: null },
      { id: 'b', name: 'Priya', userId: 'u' },
    ];
    expect(noSignInNote(members, ['b'])).toBeNull();
    expect(noSignInNote(members, ['a', 'b'])).toBe('Mia has no sign-in, so they won’t get a notification or a brief.');
  });
});

describe('due dates', () => {
  it('describes them', () => {
    expect(describeDue(task({ dueTime: '17:00' }), now)).toBe('Due today at 5:00 pm');
    expect(describeDue(task({ dueTime: '09:00' }), now)).toBe('Was due today at 9:00 am');
    expect(describeDue(task({ dueOn: '2026-12-20' }), now)).toBe('Was due Sun 20 Dec');
    expect(describeDue(task({ dueOn: null }), now)).toBe('Any time');
  });

  it('sorts open tasks by when they are due, with done ones last', () => {
    const list = [
      task({ id: 'done', doneAt: '2026-12-23T01:00:00Z' }),
      task({ id: 'any', dueOn: null }),
      task({ id: 'untimed' }),
      task({ id: 'timed', dueTime: '17:00' }),
      task({ id: 'late', dueOn: '2026-12-01' }),
    ];
    expect(sortTasks(list).map((t) => t.id)).toEqual(['late', 'timed', 'untimed', 'any', 'done']);
  });
});

describe('tasksForBrief', () => {
  const list = [
    task({ id: 'today' }),
    task({ id: 'late', dueOn: '2026-12-20' }),
    task({ id: 'any', dueOn: null }),
    task({ id: 'tomorrow', dueOn: '2026-12-24' }),
    task({ id: 'done', doneAt: '2026-12-23T01:00:00Z' }),
    task({ id: 'other', memberIds: ['me'] }),
  ];

  it('gives every assigned person the task', () => {
    for (const id of ['wife', 'daughter']) {
      expect(tasksForBrief(list, id, now, true).map((t) => [t.id, t.late])).toEqual([['late', true], ['today', false], ['any', false]]);
    }
  });

  it('keeps late and undated tasks off other days', () => {
    expect(tasksForBrief(list, 'wife', new Date(2026, 11, 24), false).map((t) => t.id)).toEqual(['tomorrow']);
  });
});

describe('the task form', () => {
  it('needs a title and at least one person', () => {
    expect(Object.keys(validateTaskDraft(newTaskDraft()))).toEqual(['title', 'memberIds']);
    expect(validateTaskDraft({ ...newTaskDraft(['a']), title: 'x', due: 'date', date: 'soon', time: '99' })).toEqual({
      date: 'Pick a date.',
      time: 'Pick a time.',
    });
  });

  it('turns choices into a date and back', () => {
    const input = draftToTask({ ...newTaskDraft(['a', 'b']), title: ' Cake ', due: 'tomorrow', time: '5 pm' }, now);
    expect(input).toEqual({ title: 'Cake', notes: null, dueOn: '2026-12-24', dueTime: '17:00', memberIds: ['a', 'b'], isPrivate: false });
    expect(taskToDraft(task({ ...input }), now)).toMatchObject({ due: 'tomorrow', time: '5:00 pm' });
    expect(draftToTask({ ...newTaskDraft(['a']), title: 'x', due: 'any', time: '5 pm' }, now)).toMatchObject({ dueOn: null, dueTime: null });
  });

  it('says who a new task went to', () => {
    const people = [{ id: 'a', name: 'Sam' }, { id: 'b', name: 'Priya' }, { id: 'c', name: 'Leo' }];
    expect(taskNotice({ title: 'Cake', memberIds: ['b', 'c'] }, people, 'a')).toBe('Task given to Priya and Leo');
    expect(taskNotice({ title: 'Cake', memberIds: ['a', 'b'] }, people, 'a')).toBe('Task given to you and Priya');
    expect(taskNotice({ title: 'Cake ', memberIds: ['a'] }, people, 'a')).toBe('Cake added');
  });
});

describe('late tasks and typed dates', () => {
  it('counts only what is late and not done', () => {
    const late = { dueOn: '2026-12-22' };
    expect(countOverdue([task(late), task({ ...late, doneAt: 'x' }), task(), task({ dueOn: null }), task({ dueTime: '09:00' })], now)).toBe(2);
  });

  it('fills in the day and time that were typed', () => {
    const draft = newTaskDraft(['wife']);
    expect(withTaskText(draft, { title: 'Bins', date: '2026-12-24', time: '19:00' }, now)).toMatchObject({ title: 'Bins', due: 'tomorrow', time: '7:00 pm' });
    expect(withTaskText(draft, { title: 'Bins', date: '2026-12-29', time: null }, now)).toMatchObject({ due: 'date', date: '2026-12-29' });
  });
});

it('counts today’s tasks: due by now or any time, and what was ticked today', () => {
  const list = [
    task(),
    task({ id: 't2', dueOn: null, memberIds: ['me'] }),
    task({ id: 't3', dueOn: '2026-12-20', doneAt: new Date(2026, 11, 23, 9).toISOString() }),
    task({ id: 't4', doneAt: new Date(2026, 11, 22, 9).toISOString() }),
    task({ id: 't5', dueOn: '2026-12-24' }),
  ];
  expect(tasksToday(list, now)).toEqual({ done: 1, total: 3 });
  expect(tasksToday(list, now, 'me')).toEqual({ done: 0, total: 1 });
});
