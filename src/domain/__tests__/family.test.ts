import { describeDays, progressFor, routinesForDay, sortItems, toRoutineInput, validateRoutine, type Routine } from '../family';

const routine: Routine = {
  id: 'r1',
  householdId: 'h1',
  memberId: 'mia',
  name: 'Morning',
  daysOfWeek: [1, 2, 3, 4, 5],
  active: true,
  items: [
    { id: 'i2', atTime: '07:30', title: 'Teeth', helperMemberId: 'priya' },
    { id: 'i3', atTime: null, title: 'Pack bag', helperMemberId: null },
    { id: 'i1', atTime: '07:00', title: 'Breakfast', helperMemberId: null },
  ],
};

describe('routines', () => {
  it('runs only on its days', () => {
    expect(routinesForDay([routine], new Date(2026, 11, 24))).toHaveLength(1); // Thursday
    expect(routinesForDay([routine], new Date(2026, 11, 26))).toHaveLength(0); // Saturday
    expect(routinesForDay([{ ...routine, active: false }], new Date(2026, 11, 24))).toHaveLength(0);
  });

  it('sorts steps by time with untimed steps last', () => {
    expect(sortItems(routine.items).map((i) => i.title)).toEqual(['Breakfast', 'Teeth', 'Pack bag']);
  });

  it('counts ticks for that day only', () => {
    const checks = [
      { routineItemId: 'i1', onDate: '2026-12-24', doneBy: 'priya' },
      { routineItemId: 'i2', onDate: '2026-12-23', doneBy: 'priya' },
    ];
    expect(progressFor(routine, checks, new Date(2026, 11, 24))).toEqual({ done: 1, total: 3 });
  });

  it('describes days in plain words', () => {
    expect(describeDays([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    expect(describeDays([5, 1, 2, 3, 4])).toBe('Weekdays');
    expect(describeDays([6, 0])).toBe('Weekends');
    expect(describeDays([1, 3])).toBe('Mon, Wed');
  });

  it('checks and tidies a routine before saving', () => {
    expect(validateRoutine('', [1], [])).toMatch(/name/);
    expect(validateRoutine('Morning', [], [])).toMatch(/day/);
    expect(validateRoutine('Morning', [1], [{ atTime: '', title: ' ', helperMemberId: null }])).toMatch(/step/);
    expect(validateRoutine('Morning', [1], [{ atTime: '7am', title: 'Teeth', helperMemberId: null }])).toMatch(/Teeth/);
    const input = toRoutineInput('mia', ' Morning ', [3, 1, 1], [
      { atTime: ' 07:00 ', title: 'Breakfast', helperMemberId: null },
      { atTime: '', title: '', helperMemberId: null },
    ]);
    expect(input).toEqual({
      memberId: 'mia',
      name: 'Morning',
      daysOfWeek: [1, 3],
      items: [{ atTime: '07:00', title: 'Breakfast', helperMemberId: null }],
    });
  });
});

it('keeps the id of steps that were saved before, so their ticks stay', () => {
  const { items } = toRoutineInput('mia', 'Morning', [1], [
    { id: 's1', atTime: '07:00', title: 'Shoes', helperMemberId: null },
    { atTime: '', title: 'Hat', helperMemberId: null },
  ]);
  expect(items).toEqual([
    { id: 's1', atTime: '07:00', title: 'Shoes', helperMemberId: null },
    { atTime: null, title: 'Hat', helperMemberId: null },
  ]);
});
