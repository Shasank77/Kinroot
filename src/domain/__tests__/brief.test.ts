import { buildBrief, buildWeekBrief, greetingParts, hello, planBriefNotifications, type BriefInput } from '../brief';
import type { BriefTask } from '../tasks';

const d = (h: number, m = 0) => new Date(2026, 11, 23, h, m);

const input: BriefInput = {
  tier: 'plus',
  meId: 'sam',
  day: d(0),
  names: new Map([
    ['sam', 'Sam'],
    ['priya', 'Priya'],
    ['mia', 'Mia'],
    ['biscuit', 'Biscuit'],
  ]),
  items: [
    {
      key: 'a',
      kind: 'activity',
      title: 'Mia: Swimming',
      start: d(16),
      end: d(16, 45),
      allDay: false,
      memberIds: ['mia', 'sam'],
      colour: '#F59E0B',
      activityId: 'a1',
      helperId: 'sam',
    },
    { key: 'e', kind: 'event', title: 'Dinner with Nan', start: d(18, 30), end: null, allDay: false, memberIds: [], colour: '#64748B', eventId: 'e1' },
    { key: 'w', kind: 'work', title: 'Sam at work', start: d(12), end: d(16), allDay: false, memberIds: ['sam'], colour: '#0F766E' },
  ],
  routines: [
    {
      id: 'r',
      householdId: 'h',
      memberId: 'biscuit',
      name: 'Feeding',
      daysOfWeek: [3],
      active: true,
      items: [
        { id: 'i2', atTime: '18:00', title: 'Evening walk', helperMemberId: 'sam' },
        { id: 'i1', atTime: '07:00', title: 'Breakfast', helperMemberId: 'priya' },
      ],
    },
  ],
  tasks: [],
  myWork: [
    {
      id: 'w1',
      jobId: 'cafe',
      memberId: 'sam',
      kind: 'shift',
      startsAt: d(12).toISOString(),
      endsAt: d(16).toISOString(),
      breakMinutes: 30,
      fixedAmount: null,
      status: 'planned',
      notes: null,
    },
  ],
  jobs: [
    {
      id: 'cafe',
      householdId: 'h',
      memberId: 'sam',
      name: 'Corner Cafe',
      kind: 'employer',
      workType: null,
      payType: 'hourly',
      baseRate: 30,
      currency: 'AUD',
      payCycle: 'weekly',
      payCycleAnchor: null,
      colour: '#0F766E',
    },
  ],
  incomeThisPeriod: 412.5,
  upcoming: [{ key: 'b', title: "Mia's birthday", date: new Date(2026, 11, 28), daysAway: 5, remindNow: true, memberId: 'mia', age: 3 }],
  shoppingToBuy: 7,
};

describe('morning brief', () => {
  it('builds the full brief on Plus', () => {
    const brief = buildBrief(input);
    expect(brief.headline).toBe('You finish work at 4 pm, then Swimming for Mia at 4 pm. 1 more plan and 1 routine step to help with.');
    expect(brief.sections.map((s) => s.heading)).toEqual([
      'Your work',
      'Your plans',
      'You are helping with',
      'Birthdays and events this week',
      'Income so far',
      'Shopping',
    ]);
    expect(brief.sections[0].lines).toEqual(['12:00 pm to 4:00 pm: Corner Cafe']);
    expect(brief.sections[1].lines[0]).toBe('6:30 pm: Dinner with Nan');
    expect(brief.sections[2].lines).toEqual(['4:00 pm: Mia: Swimming', '6:00 pm: Biscuit: Evening walk']);
    expect(brief.sections[3].lines).toEqual(["In 5 days: Mia's birthday (3)"]);
    expect(brief.sections[4].lines[0]).toBe('About A$413 this pay period, before tax.');
  });

  it('says what is still planned beside income so far, when there is any', () => {
    const line = (soFar: number, planned: number) =>
      buildBrief({ ...input, incomeThisPeriod: soFar, incomePlanned: planned }).sections.find((s) => s.heading === 'Income so far')?.lines;
    expect(line(0, 288)).toEqual(['About A$0 (A$288 more planned) this pay period, before tax.']);
    expect(line(288, 0)).toEqual(['About A$288 this pay period, before tax.']);
  });

  it('keeps the Free brief to the essentials', () => {
    const brief = buildBrief({ ...input, tier: 'free' });
    expect(brief.headline).toBe('You finish work at 4 pm, then Swimming for Mia at 4 pm. 1 more plan.');
    expect(brief.sections.map((s) => s.heading)).toEqual(['Your work', 'Your plans']);
    expect(brief.sections[1].lines[0]).toBe('4:00 pm: Mia: Swimming');
  });

  it('adds events from the phone calendar', () => {
    const brief = buildBrief({
      ...input,
      tier: 'free',
      items: [
        ...input.items,
        { key: 'p', kind: 'phone', title: 'Dentist', start: d(9, 30), end: d(10), allDay: false, memberIds: ['sam'], colour: '#2563EB', source: 'Home' },
      ],
    });
    expect(brief.headline).toBe('You finish work at 4 pm, then Swimming for Mia at 4 pm. 2 more plans.');
    expect(brief.sections[1]).toEqual({ heading: 'Your calendar', lines: ['9:30 am: Dentist'] });
  });

  it('says so when the day is clear', () => {
    const brief = buildBrief({
      ...input,
      items: [],
      routines: [],
      myWork: [],
      upcoming: [],
      shoppingToBuy: 0,
      incomeThisPeriod: undefined,
    });
    expect(brief.headline).toBe('A clear day for you. Nothing planned yet.');
    expect(brief.sections).toEqual([]);
  });
});

describe('brief for the day after an overnight plan', () => {
  it('says until when, not the start time of the day before', () => {
    const camp = { ...input.items[1], title: 'Camp', start: new Date(2026, 11, 22, 18), end: d(9) };
    const brief = buildBrief({ ...input, items: [camp], routines: [], myWork: [] });
    expect(brief.sections[0].lines).toEqual(['Until 9:00 am: Camp']);
  });
});

describe('the first sentence of the day', () => {
  const sentence = (patch: Partial<BriefInput>) =>
    buildBrief({ ...input, items: [], routines: [], myWork: [], upcoming: [], incomeThisPeriod: undefined, shoppingToBuy: 0, ...patch }).headline;
  const dentist = { ...input.items[1], key: 'd', title: 'Dentist', start: d(9, 30) };

  it('puts work and the nearest plan in the order they happen', () => {
    expect(sentence({ myWork: input.myWork })).toBe('You work 12 pm to 4 pm.');
    expect(sentence({ myWork: input.myWork, items: [dentist] })).toBe('Dentist at 9:30 am, then work from 12 pm to 4 pm.');
    expect(sentence({ myWork: input.myWork, items: [dentist, input.items[1]] })).toBe('You finish work at 4 pm, then Dinner with Nan at 6:30 pm. 1 more plan.');
  });

  it('names a single plan for the whole day', () => {
    expect(sentence({ items: [{ ...dentist, title: 'Camp', allDay: true, start: d(0) }] })).toBe('Camp.');
  });
});

describe('brief for another day', () => {
  it('does not say today or count down', () => {
    const brief = buildBrief({
      ...input,
      readOnTheDay: false,
      incomeThisPeriod: undefined,
      shoppingToBuy: 0,
      items: [
        ...input.items,
        { key: 'b', kind: 'birthday', title: "Mia's birthday (3)", start: d(0), end: null, allDay: true, memberIds: ['mia'], colour: '#F59E0B' },
      ],
    });
    expect(brief.headline).toBe("You finish work at 4 pm, then Swimming for Mia at 4 pm. 1 more plan, 1 routine step to help with and Mia's birthday.");
    expect(brief.sections.map((s) => s.heading)).toEqual(['Your work', 'Your plans', 'You are helping with', 'Birthdays']);
    expect(brief.sections[3].lines).toEqual(["Mia's birthday (3)"]);
  });
});

describe('week brief', () => {
  // Monday 21 to Sunday 27 December 2026; the input above is for Wednesday 23.
  const dates = Array.from({ length: 7 }, (_, i) => new Date(2026, 11, 21 + i));
  const empty: BriefInput = {
    ...input,
    items: [],
    routines: [],
    myWork: [],
    upcoming: [],
    incomeThisPeriod: undefined,
    shoppingToBuy: 0,
  };
  const week = (byIndex: Record<number, Partial<BriefInput>>, base = empty) =>
    dates.map((date, i) => ({ date, input: { ...base, ...byIndex[i], day: date } }));
  const shift = (day: number) => ({
    ...input.myWork[0],
    id: `w${day}`,
    startsAt: new Date(2026, 11, day, 12).toISOString(),
    endsAt: new Date(2026, 11, day, 16).toISOString(),
  });

  it('gathers every day, with the day in front of each line', () => {
    const brief = buildWeekBrief(week({ 2: input }));
    expect(brief.headline).toBe('You work Wed, with 1 plan and 2 things to help with.');
    expect(brief.sections).toEqual([
      { heading: 'Your work', lines: ['Wed, 12:00 pm to 4:00 pm: Corner Cafe'] },
      { heading: 'Your plans', lines: ['Wed, 6:30 pm: Dinner with Nan'] },
      { heading: 'You are helping with', lines: ['Wed, 4:00 pm: Mia: Swimming', 'Wed, 6:00 pm: Biscuit: Evening walk'] },
      { heading: 'Income so far', lines: ['About A$413 this pay period, before tax.'] },
      { heading: 'Shopping', lines: ['7 items on the list.'] },
    ]);
  });

  it('puts the same thing on several days on one line', () => {
    const routines = input.routines;
    const brief = buildWeekBrief(
      week({ 0: { myWork: [shift(21)] }, 1: { myWork: [shift(22)] }, 2: { myWork: [shift(23)] }, 4: { myWork: [shift(25)] } }, { ...empty, routines }),
    );
    expect(brief.headline).toBe('You work Mon, Tue, Wed, Fri, with 1 thing to help with.');
    expect(brief.sections[0].lines).toEqual(['Mon, Tue, Wed, Fri, 12:00 pm to 4:00 pm: Corner Cafe']);
    expect(brief.sections[1].lines).toEqual(['Every day, 6:00 pm: Biscuit: Evening walk']);
    const run = buildWeekBrief(week({ 0: { myWork: [shift(21)] }, 1: { myWork: [shift(22)] }, 2: { myWork: [shift(23)] } }));
    expect(run.sections[0].lines).toEqual(['Mon to Wed, 12:00 pm to 4:00 pm: Corner Cafe']);
  });

  it('lists something past midnight once, and a birthday on its day', () => {
    const party = { ...input.items[1], key: 'p', title: 'Party', start: d(22), end: new Date(2026, 11, 24, 1) };
    const birthday = { ...input.items[1], key: 'b', kind: 'birthday' as const, title: "Mia's birthday (3)", allDay: true };
    const brief = buildWeekBrief(week({ 2: { items: [party] }, 3: { items: [birthday, party] } }));
    expect(brief.headline).toBe("1 plan and Mia's birthday.");
    expect(brief.sections.map((s) => s.lines)).toEqual([['Wed, 10:00 pm: Party'], ["Thu: Mia's birthday (3)"]]);
  });

  it('says until when for something that began before the week', () => {
    const camp = { ...input.items[1], key: 'c', title: 'Camp', start: new Date(2026, 11, 20, 18), end: new Date(2026, 11, 21, 9) };
    expect(buildWeekBrief(week({ 0: { items: [camp] } })).sections[0].lines).toEqual(['Mon, until 9:00 am: Camp']);
  });

  it('keeps the Free week to the essentials and says when it is clear', () => {
    expect(buildWeekBrief(week({ 2: { ...input, tier: 'free' } }, { ...empty, tier: 'free' })).sections.map((s) => s.heading)).toEqual([
      'Your work',
      'Your plans',
    ]);
    expect(buildWeekBrief(week({}))).toEqual({ headline: 'A clear week for you. Nothing planned yet.', sections: [] });
  });
});

describe('brief notifications', () => {
  const day = (n: number, headline: string) => ({ date: new Date(2026, 11, 23 + n), brief: { headline, sections: [] } });
  const days = [day(0, 'Today stuff'), day(1, 'Tomorrow stuff'), day(2, 'Later stuff')];

  it('plans morning and evening notifications from now on', () => {
    const planned = planBriefNotifications(days, { enabled: true, morning: '06:00', evening: '20:00' }, new Date(2026, 11, 23, 9));
    expect(planned.map((p) => [p.identifier, p.at.getHours(), p.body])).toEqual([
      ['kinroot-brief-evening-2026-12-23', 20, 'Tomorrow stuff'],
      ['kinroot-brief-morning-2026-12-24', 6, 'Tomorrow stuff'],
      ['kinroot-brief-evening-2026-12-24', 20, 'Later stuff'],
      ['kinroot-brief-morning-2026-12-25', 6, 'Later stuff'],
    ]);
  });

  it('plans nothing when the brief is off', () => {
    expect(planBriefNotifications(days, { enabled: false, morning: '06:00', evening: null }, new Date(2026, 11, 23))).toEqual([]);
  });
});

describe('tasks in the brief', () => {
  const task = (patch: Partial<BriefTask>): BriefTask => ({
    id: 't1',
    householdId: 'h',
    title: 'Pick up the cake',
    notes: null,
    dueOn: '2026-12-23',
    dueTime: '17:00',
    memberIds: ['sam', 'priya', 'mia'],
    createdBy: 'priya',
    doneAt: null,
    doneBy: null,
    late: false,
    ...patch,
  });
  const base: BriefInput = { ...input, tier: 'free', items: [], routines: [], myWork: [], upcoming: [], tasks: [] };

  it('lists my tasks on every plan, with who else is on them', () => {
    const brief = buildBrief({ ...base, tasks: [task({}), task({ id: 't2', title: 'Book the car', dueOn: null, dueTime: null, memberIds: ['sam'] })] });
    expect(brief.headline).toBe('2 tasks to do.');
    expect(brief.sections).toEqual([
      { heading: 'Your tasks', lines: ['5:00 pm: Pick up the cake (with Priya and Mia)', 'Book the car (any time)'] },
    ]);
  });

  it('says when a task is late instead of giving the old time', () => {
    expect(buildBrief({ ...base, tasks: [task({ late: true, memberIds: ['sam'] })] }).sections[0].lines).toEqual(['Pick up the cake (late)']);
  });

  it('puts the day in front in the week brief', () => {
    const days = [21, 22, 23].map((day) => ({
      date: new Date(2026, 11, day),
      input: { ...base, tasks: day === 23 ? [task({ memberIds: ['sam'] })] : [] },
    }));
    const brief = buildWeekBrief(days);
    expect(brief.headline).toBe('1 task.');
    expect(brief.sections).toEqual([{ heading: 'Your tasks', lines: ['Wed, 5:00 pm: Pick up the cake'] }]);
  });
});

describe('the brief is personal', () => {
  const item = (key: string, kind: 'event' | 'activity', memberIds: string[], helperId?: string): BriefInput['items'][number] => ({
    key, kind, title: key, start: d(10), end: null, allDay: false, memberIds, colour: '#64748B', helperId,
  });
  const mixed: BriefInput = {
    ...input,
    routines: [], myWork: [], upcoming: [], incomeThisPeriod: undefined, shoppingToBuy: 0,
    items: [
      item('mine', 'event', ['sam']),
      item('shared', 'event', ['sam', 'priya']),
      item('household', 'event', []),
      item('hers', 'event', ['priya']),
      item('her class', 'activity', ['mia', 'priya'], 'priya'),
      item('my class', 'activity', ['sam']),
      item('I help', 'activity', ['mia', 'sam'], 'sam'),
    ],
  };
  const at10 = (names: string[]) => names.map((n) => `10:00 am: ${n}`);

  test('a day has what I do or help with and what is for the whole household', () => {
    expect(buildBrief(mixed)).toEqual({
      headline: 'Mine at 10 am, then shared at 10 am. 3 more plans.',
      sections: [
        { heading: 'Your plans', lines: at10(['mine', 'shared', 'household', 'my class']) },
        { heading: 'You are helping with', lines: at10(['I help']) },
      ],
    });
    // Free has no helping part, so it stays with the plans.
    expect(buildBrief({ ...mixed, tier: 'free' }).sections).toEqual([
      { heading: 'Your plans', lines: at10(['mine', 'shared', 'household', 'my class', 'I help']) },
    ]);
  });

  test('a week too, and it is clear when only others have plans', () => {
    expect(buildWeekBrief([{ date: d(0), input: mixed }]).headline).toBe('4 plans and 1 thing to help with.');
    const others = { ...mixed, items: mixed.items.filter((i) => i.key.startsWith('her')) };
    expect(buildWeekBrief([{ date: d(0), input: others }])).toEqual({ headline: 'A clear week for you. Nothing planned yet.', sections: [] });
    expect(buildBrief(others).headline).toBe('A clear day for you. Nothing planned yet.');
  });
});

describe('the greeting on Today', () => {
  const said = (patch: Partial<BriefInput>, now: Date) => greetingParts({ ...input, ...patch }, now).map((p) => p.text).join('');
  const task: BriefTask = { id: 't', householdId: 'h', title: 'Book the car', notes: null, memberIds: ['sam'], dueOn: null, dueTime: null, createdBy: null, doneAt: null, doneBy: null, late: false };

  test('goes by the clock', () => {
    expect([2, 7, 13, 19].map((h) => hello(d(h)))).toEqual(['Hello', 'Good morning', 'Good afternoon', 'Good evening']);
  });

  test('says what the day holds, with the numbers standing out', () => {
    expect(said({ tasks: [task] }, d(6))).toBe('You have 1 shift at 12 pm, 1 task, 2 plans and 1 routine step to help with.');
    expect(greetingParts(input, d(6)).filter((p) => p.strong).map((p) => p.text)).toEqual(['1 shift at 12 pm', '2 plans', '1 routine step']);
  });

  test('counts only what is still to come', () => {
    expect(said({}, d(13))).toBe('You have 1 shift until 4 pm, 2 plans and 1 routine step to help with.');
    expect(said({}, d(17))).toBe('You have 1 plan at 6:30 pm and 1 routine step to help with.');
    expect(said({}, d(20))).toBe('That’s everything for today.');
  });

  test('a shift that began last night still counts', () => {
    const night = { ...input.items[2], start: new Date(2026, 11, 22, 22), end: d(6) };
    expect(said({ items: [night], routines: [], myWork: [] }, d(5))).toBe('You have 1 shift until 6 am.');
  });

  test('leaves out routine steps that are ticked', () => {
    const words = (ticked: string[], patch: Partial<BriefInput> = {}) => greetingParts({ ...input, ...patch }, d(17), new Set(ticked)).map((p) => p.text).join('');
    expect(words(['i1'])).toBe('You have 1 plan at 6:30 pm and 1 routine step to help with.');
    expect(words(['i2'])).toBe('You have 1 plan at 6:30 pm.');
    expect(words(['i2'], { items: [], myWork: [] })).toBe('That’s everything for today.');
  });

  test('tells the shift that is on from one much later', () => {
    const shift = (start: Date, end: Date) => ({ ...input.items[2], key: `w${start.getTime()}`, start, end });
    const lastNight = shift(new Date(2026, 11, 22, 19, 15), d(6, 25));
    const tonight = shift(d(19, 15), new Date(2026, 11, 24, 5, 15));
    const words = (items: BriefInput['items'], now: Date) => said({ items, routines: [], myWork: [] }, now);
    expect(words([lastNight, tonight], d(5))).toBe('You have 1 shift until 6:25 am and another at 7:15 pm.');
    expect(words([lastNight, tonight], d(8))).toBe('You have 1 shift at 7:15 pm.');
    expect(words([lastNight, shift(d(12), d(14)), tonight], d(5))).toBe('You have 1 shift until 6:25 am and 2 more from 12 pm.');
    // Back to back, they are one stretch with one end.
    expect(words([shift(d(7), d(11)), shift(d(12), d(16))], d(8))).toBe('You have 2 shifts until 4 pm.');
  });

  test('never counts other people’s plans', () => {
    const theirs = { ...input.items[2], memberIds: ['priya'] };
    expect(said({ items: [theirs], routines: [], myWork: [] }, d(6))).toBe('A clear day for you.');
  });

  test('says whose birthday it is, and days off', () => {
    const birthday = { key: 'b', kind: 'birthday' as const, title: 'Mia’s birthday (4)', start: d(0), end: null, allDay: true, memberIds: ['mia'], colour: '#F59E0B' };
    const off = { ...birthday, key: 'o', kind: 'off' as const, title: 'Sam is off', memberIds: ['sam'] };
    expect(said({ items: [birthday, off], routines: [], myWork: [] }, d(6))).toBe('A clear day for you. You’re off work today. It’s Mia’s birthday.');
    expect(said({ items: [{ ...birthday, memberIds: ['sam'] }], routines: [], myWork: [] }, d(6))).toBe('A clear day for you. It’s your birthday.');
  });
});
