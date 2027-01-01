import { ACCESS_PRESETS } from '@/domain/access';
import { toDateText } from '@/domain/eventInput';
import { addDays, startOfDay } from '@/domain/recurrence';
import { createSampleRepo } from '../sampleRepo';

describe('sample household', () => {
  it('starts with the sample household and its five members', async () => {
    const repo = createSampleRepo();
    const mine = await repo.myHousehold();
    expect(mine?.me.name).toBe('Sam');
    expect(await repo.listMembers(mine!.household.id)).toHaveLength(5);
  });

  it('adds, edits and removes a dependent', async () => {
    const repo = createSampleRepo();
    const added = await repo.addDependent('h1', { name: ' Nan ', kind: 'other', colour: '#0EA5E9', birthday: null });
    expect(added.name).toBe('Nan');
    const updated = await repo.updateMember(added.id, { name: 'Grandma' });
    expect(updated.name).toBe('Grandma');
    await repo.removeMember(added.id);
    expect((await repo.listMembers('h1')).some((m) => m.id === added.id)).toBe(false);
  });

  it('keeps to the plan limit for dependents', async () => {
    const repo = createSampleRepo({ plan: 'free' });
    await expect(
      repo.addDependent('h1', { name: 'Nan', kind: 'other', colour: '#0EA5E9', birthday: null }),
    ).rejects.toThrow(/no more dependents/);
  });

  it('will not turn a dependent into an adult or remove you', async () => {
    const repo = createSampleRepo();
    await expect(repo.updateMember('m3', { kind: 'adult' })).rejects.toThrow(/invite/);
    await expect(repo.removeMember('m1')).rejects.toThrow(/yourself/);
  });

  it('creates a household for a new person and lets someone join with a code', async () => {
    const repo = createSampleRepo({ empty: true });
    expect(await repo.myHousehold()).toBeNull();
    const id = await repo.createHousehold({ name: 'Home', displayName: 'Ana', timeZone: 'Australia/Sydney', country: 'AU', state: 'NSW' });
    const code = await repo.createInvite(id, 'adult');
    await expect(repo.joinHousehold('WRONG123', 'Ben')).rejects.toThrow(/not valid/);
    await repo.joinHousehold(code, 'Ben');
    expect((await repo.listMembers(id)).map((m) => m.name)).toEqual(['Ana', 'Ben']);
  });
});

describe('sample calendar', () => {
  it('has repeating sample events and work times, and adds, edits and deletes events', async () => {
    const repo = createSampleRepo();
    const events = await repo.listEvents('h1', new Date(), new Date());
    expect(events.length).toBeGreaterThanOrEqual(3);
    expect((await repo.busyBlocks('h1', new Date(), new Date())).length).toBeGreaterThan(0);

    const input = {
      title: 'Dentist',
      type: 'event' as const,
      startsAt: new Date(2026, 11, 30, 10).toISOString(),
      endsAt: null,
      allDay: false,
      repeatRule: null,
      memberIds: ['m3'],
      remindDaysBefore: 1,
    };
    const created = await repo.createEvent('h1', input);
    expect((await repo.getEvent(created.id))?.title).toBe('Dentist');
    await repo.updateEvent(created.id, { ...input, title: 'Dentist (Mia)' });
    expect((await repo.getEvent(created.id))?.title).toBe('Dentist (Mia)');
    await repo.deleteEvent(created.id);
    expect(await repo.getEvent(created.id)).toBeNull();
  });
});

describe('sample work', () => {
  const jobInput = {
    name: 'Night fill',
    kind: 'employer' as const,
    workType: null,
    payType: 'hourly' as const,
    baseRate: 31,
    currency: 'AUD',
    payCycle: 'fortnightly' as const,
    payCycleAnchor: null,
    colour: '#8B5CF6',
  };

  it('keeps to the job limit of the plan', async () => {
    const free = createSampleRepo({ plan: 'free', empty: true });
    const hid = await free.createHousehold({ name: 'Home', displayName: 'Ana', timeZone: 'Australia/Sydney', country: 'AU', state: null });
    const me = (await free.myHousehold())!.me;
    await free.createJob(hid, me.id, jobInput);
    await expect(free.createJob(hid, me.id, jobInput)).rejects.toThrow(/no more jobs/);
  });

  it('logs several entries a day, and keeps them when a job is archived', async () => {
    const repo = createSampleRepo();
    const job = await repo.createJob('h1', 'm1', jobInput);
    const day = new Date(2026, 11, 28);
    const [a, b] = await repo.createWorkEntries('h1', 'm1', [
      { jobId: job.id, kind: 'shift', startsAt: new Date(2026, 11, 28, 6).toISOString(), endsAt: new Date(2026, 11, 28, 9).toISOString(), breakMinutes: 0, fixedAmount: null, status: 'planned', notes: null },
      { jobId: 'j1', kind: 'shift', startsAt: new Date(2026, 11, 28, 12).toISOString(), endsAt: new Date(2026, 11, 28, 16).toISOString(), breakMinutes: 30, fixedAmount: null, status: 'planned', notes: null },
    ]);
    const list = await repo.listWorkEntries('m1', day, new Date(2026, 11, 29));
    expect(list.map((e) => e.id)).toEqual([a.id, b.id]);
    await repo.archiveJob(job.id);
    expect((await repo.listJobs('m1')).some((j) => j.id === job.id)).toBe(false);
    expect(await repo.listWorkEntries('m1', day, new Date(2026, 11, 29))).toHaveLength(2);
    await expect(
      repo.createWorkEntries('h1', 'm1', [{ ...a, jobId: job.id }]),
    ).rejects.toThrow(/Pick one of your jobs/);
  });

  it('shows work times on the timeline', async () => {
    const repo = createSampleRepo();
    const blocks = await repo.busyBlocks('h1', new Date(), new Date());
    expect(blocks.some((b) => b.memberId === 'm1')).toBe(true);
  });
});

describe('sample regular shifts and time off', () => {
  const input = {
    jobId: 'j1',
    kind: 'shift' as const,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    everyWeeks: 1,
    startsOn: '',
    endsOn: null,
    startTime: '05:00',
    endTime: '06:00',
    breakMinutes: 0,
    publicHolidays: 'work' as const,
    roster: null,
  };
  const day = (n: number) => addDays(startOfDay(new Date()), n);
  const text = (n: number) => toDateText(day(n));

  it('fills in shifts, keeps single changes, and takes shifts off for a holiday', async () => {
    const repo = createSampleRepo();
    const on = async (n: number) => (await repo.listWorkEntries('m1', day(n), day(n + 1)))[0];
    await repo.saveRegularShift('h1', 'm1', null, { ...input, startsOn: text(1) });
    const [shift] = await repo.listRegularShifts('m1');
    expect(await repo.listWorkEntries('m1', day(2), day(9))).toHaveLength(7);

    await repo.deleteWorkEntry((await on(2)).id);
    const third = await on(3);
    await repo.updateWorkEntry(third.id, { ...third, breakMinutes: 15 });
    await repo.saveRegularShift('h1', 'm1', shift.id, { ...input, startsOn: text(1), startTime: '04:00' });
    expect(await on(2)).toBeUndefined();
    expect((await on(3)).breakMinutes).toBe(15);
    expect(new Date((await on(4)).startsAt).getHours()).toBe(4);

    const off = { kind: 'holiday' as const, title: null, startsOn: text(4), endsOn: text(5), paid: true };
    await repo.saveTimeOff('h1', 'm1', null, off);
    const [saved] = await repo.listTimeOff('m1', day(0));
    expect([(await on(4)).off, (await on(5)).off, (await on(6)).off]).toEqual(['paid', 'paid', null]);
    await expect(repo.saveTimeOff('h1', 'm1', null, off)).rejects.toThrow(/already have time off/);
    await repo.workAnyway((await on(4)).id);
    await repo.saveTimeOff('h1', 'm1', saved.id, { ...off, endsOn: text(6), paid: false });
    expect([(await on(4)).off, (await on(5)).off, (await on(6)).off]).toEqual([null, 'unpaid', 'unpaid']);
    await repo.deleteTimeOff(saved.id);
    expect((await on(5)).off).toBeNull();

    await repo.deleteRegularShift(shift.id);
    expect(await repo.listWorkEntries('m1', day(2), day(30))).toHaveLength(0);
  });

  it('keeps past shifts when the first day moves later', async () => {
    const repo = createSampleRepo();
    const regularOnes = async (from: number, to: number) =>
      (await repo.listWorkEntries('m1', day(from), day(to))).filter((w) => w.regularShiftId === shift.id);
    await repo.saveRegularShift('h1', 'm1', null, { ...input, startsOn: text(-10) });
    const shift = (await repo.listRegularShifts('m1')).find((r) => r.startsOn === text(-10))!;
    const past = await regularOnes(-10, 0);
    expect(past.length).toBeGreaterThan(0);
    await repo.saveRegularShift('h1', 'm1', shift.id, { ...input, startsOn: text(20), startTime: '04:00' });
    expect(await regularOnes(-10, 0)).toEqual(past);
    expect(await regularOnes(1, 20)).toHaveLength(0);
    expect(await regularOnes(20, 21)).toHaveLength(1);
  });
});

describe('sample family schedules', () => {
  it('saves activities and routines, and ticks steps per day', async () => {
    const repo = createSampleRepo();
    const activity = await repo.saveActivity('h1', null, {
      memberId: 'm3',
      title: 'Dance',
      place: null,
      startsAt: new Date(2026, 11, 26, 10).toISOString(),
      endsAt: null,
      repeatRule: 'FREQ=WEEKLY;BYDAY=SA',
      helperMemberId: 'm1',
      notes: null,
    });
    expect((await repo.listActivities('h1')).some((a) => a.id === activity.id)).toBe(true);
    await repo.deleteActivity(activity.id);
    expect((await repo.listActivities('h1')).some((a) => a.id === activity.id)).toBe(false);

    const routine = await repo.saveRoutine('h1', null, {
      memberId: 'm5',
      name: 'Vet care',
      daysOfWeek: [6],
      items: [{ atTime: '09:00', title: 'Brush coat', helperMemberId: 'm4' }],
    });
    const step = routine.items[0].id;
    await repo.setRoutineCheck('h1', step, '2026-12-26', true, 'm4');
    expect(await repo.listRoutineChecks('h1', '2026-12-26')).toEqual([{ routineItemId: step, onDate: '2026-12-26', doneBy: 'm4' }]);
    expect(await repo.listRoutineChecks('h1', '2026-12-27')).toEqual([]);
    await repo.setRoutineCheck('h1', step, '2026-12-26', false, 'm4');
    expect(await repo.listRoutineChecks('h1', '2026-12-26')).toEqual([]);
    await repo.deleteRoutine(routine.id);
    expect((await repo.listRoutines('h1')).some((r) => r.id === routine.id)).toBe(false);
  });
});

describe('sample shopping list', () => {
  it('adds, ticks, removes and clears items', async () => {
    const repo = createSampleRepo();
    const [list] = await repo.listShoppingLists('h1');
    expect(list.quickPicks).toBeNull();
    await repo.setQuickPicks(list.id, ['Tea']);
    expect((await repo.listShoppingLists('h1'))[0].quickPicks).toEqual(['Tea']);
    const added = await repo.addShoppingItem('h1', list.id, { name: ' Eggs ', quantity: '12', aisle: null }, 'm1');
    expect(added).toMatchObject({ name: 'Eggs', quantity: '12', addedBy: 'm1', checkedAt: null });
    await repo.setShoppingItemQuantity(added.id, '18');
    expect((await repo.listShoppingItems(list.id)).find((i) => i.id === added.id)?.quantity).toBe('18');
    await repo.setShoppingItemChecked(added.id, true, 'm2');
    const ticked = (await repo.listShoppingItems(list.id)).find((i) => i.id === added.id);
    expect(ticked?.checkedBy).toBe('m2');
    await repo.clearCheckedItems(list.id);
    expect((await repo.listShoppingItems(list.id)).some((i) => i.id === added.id)).toBe(false);
    const before = (await repo.listShoppingItems(list.id)).length;
    await repo.deleteShoppingItem('s1');
    expect(await repo.listShoppingItems(list.id)).toHaveLength(before - 1);
  });
});

describe('promo codes in sample mode', () => {
  it('takes one well-formed code and gives Pro from the end of the launch offer to 30 April 2027', async () => {
    const repo = createSampleRepo({ plan: 'free' });
    expect(await repo.redeemPromoCode('not a code')).toBeNull();
    const grant = await repo.redeemPromoCode('kin-abcd-2345');
    expect(grant?.plan).toBe('pro');
    expect(new Date(grant!.startsAt).getTime()).toBeGreaterThanOrEqual(new Date('2027-01-31T12:59:59Z').getTime());
    expect(grant!.endsAt).toBe(new Date('2027-04-30T13:59:59Z').toISOString());
    await expect(repo.redeemPromoCode('KIN-WXYZ-6789')).rejects.toThrow(/already used/);
    expect((await repo.planDetails()).promo).toEqual(grant);
  });
});

describe('sample account deletion', () => {
  it('previews the sample household and refuses to delete', async () => {
    const repo = createSampleRepo();
    const [preview] = await repo.accountDeletionPreview();
    expect(preview.householdName).toBe('Sample household');
    expect(preview.dependents).toBeGreaterThan(0);
    await expect(repo.deleteMyAccount()).rejects.toThrow('Sample mode');
  });
});

describe('sample access', () => {
  it('lets the primary holder set access and hand over the role', async () => {
    const repo = createSampleRepo();
    const mine = await repo.myHousehold();
    expect(mine?.me.access).toBe('full');
    const members = await repo.listMembers('h1');
    const other = members.find((m) => m.kind === 'adult' && m.userId !== 'sample-user')!;
    await repo.setMemberPermissions(other.id, ACCESS_PRESETS.own);
    expect((await repo.listMembers('h1')).find((m) => m.id === other.id)?.access).toBe('own');
    await expect(repo.setMemberPermissions(mine!.me.id, ACCESS_PRESETS.family)).rejects.toThrow('full access');
    await repo.transferPrimary(other.id);
    expect((await repo.myHousehold())?.household.primaryUserId).toBe(other.userId);
    expect((await repo.listMembers('h1')).find((m) => m.id === other.id)?.access).toBe('full');
  });

  it('keeps the access chosen in an invite', async () => {
    const repo = createSampleRepo({ empty: true });
    await repo.createHousehold({ name: 'Home', displayName: 'Sam', timeZone: 'Australia/Sydney', country: 'AU', state: 'NSW' });
    const code = await repo.createInvite('h1', 'teen', undefined, { access: 'own', email: 'leo@example.com' });
    await repo.joinHousehold(code, 'Leo');
    expect((await repo.listMembers('h1')).find((m) => m.name === 'Leo')?.access).toBe('own');
  });
});

describe('sample tasks', () => {
  it('assigns a task to several people, ticks it once and deletes it', async () => {
    const repo = createSampleRepo();
    const task = await repo.saveTask('h1', null, { title: 'Pick up the cake', notes: null, dueOn: null, dueTime: null, memberIds: ['m2', 'm4'] });
    expect(task).toMatchObject({ memberIds: ['m2', 'm4'], createdBy: 'm1', doneAt: null });
    await repo.setTaskDone(task.id, true);
    expect((await repo.listTasks('h1')).find((t) => t.id === task.id)).toMatchObject({ doneBy: 'm1' });
    await repo.deleteTask(task.id);
    expect((await repo.listTasks('h1')).some((t) => t.id === task.id)).toBe(false);
  });

  it('clears notices once read', async () => {
    const repo = createSampleRepo();
    const notices = await repo.listNotices('m1');
    expect(notices).toHaveLength(1);
    await repo.markNoticesRead(notices.map((n) => n.id));
    expect(await repo.listNotices('m1')).toEqual([]);
  });

  it('keeps health off until it is turned on, and deletes it all when turned off', async () => {
    const repo = createSampleRepo();
    const from = new Date(Date.now() - 8 * 86_400_000);
    const to = new Date(Date.now() + 8 * 86_400_000);
    expect(await repo.getHealthSettings('m1')).toBeNull();
    await repo.saveHealthSettings('h1', 'm1', { bedtime: '22:30', sleepMinutes: 480, muteWhileAsleep: false });
    expect((await repo.listWorkouts('m1', from, to)).length).toBeGreaterThan(0);
    await repo.setEnergy('h1', 'm1', '2026-12-24', 'low');
    await repo.setHabit('h1', 'm1', '2026-12-24', 'water', true);
    expect(await repo.getHealthDay('m1', '2026-12-24')).toEqual({ energy: 'low', habits: ['water'] });
    await repo.deleteHealthData('m1');
    expect(await repo.listWorkouts('m1', from, to)).toEqual([]);
    expect(await repo.getHealthDay('m1', '2026-12-24')).toEqual({ energy: null, habits: [] });
  });

  it('starts challenges on Pro only, and takes back phone minutes with the health data', async () => {
    const input = { title: 'Walk', goalMinutes: 100, startsOn: '2026-12-20', endsOn: '2026-12-26' };
    await expect(createSampleRepo().saveChallenge('h1', 'm1', null, input)).rejects.toThrow('part of Pro');
    const repo = createSampleRepo({ plan: 'pro', empty: true });
    await repo.saveChallenge('h1', 'm1', null, input);
    const [{ id }] = await repo.listChallenges('h1', '2026-12-26');
    expect(await repo.listChallenges('h1', '2026-12-27')).toEqual([]);
    await repo.addChallengeMinutes({ householdId: 'h1', challengeId: id, memberId: 'm3', addedBy: 'm1', onDate: '2026-12-21', minutes: 20 });
    await repo.setAutoMinutes(id, 'm1', '2026-12-21', 30);
    await repo.setAutoMinutes(id, 'm1', '2026-12-21', 45);
    const minutes = async () => (await repo.listChallenges('h1', '2026-12-20'))[0].minutes.map((m) => [m.memberId, m.minutes, m.source]);
    expect(await minutes()).toEqual([['m3', 20, 'manual'], ['m1', 45, 'auto']]);
    await repo.deleteHealthData('m1');
    expect(await minutes()).toEqual([['m3', 20, 'manual']]);
  });
});

describe('sample reminders', () => {
  it('keeps one choice per plan', async () => {
    const repo = createSampleRepo();
    await repo.setReminder('h1', 'm1', { eventId: 'e1' }, { enabled: true, minutesBefore: 30 });
    await repo.setReminder('h1', 'm1', { activityId: 'a1' }, { enabled: true, minutesBefore: null });
    await repo.setReminder('h1', 'm1', { eventId: 'e1' }, { enabled: false, minutesBefore: null });
    expect(await repo.listReminders('m1')).toEqual([
      { eventId: null, activityId: 'a1', taskId: null, enabled: true, minutesBefore: null },
      { eventId: 'e1', activityId: null, taskId: null, enabled: false, minutesBefore: null },
    ]);
  });
});

describe('steps inside a plan', () => {
  it('ticks them for one day, and forgets them with the plan', async () => {
    const repo = createSampleRepo();
    const day = startOfDay(new Date());
    const target = { eventId: 'e1' };
    await repo.setPlanCheck('h1', target, toDateText(day), 'Lunch box', true);
    await repo.setPlanCheck('h1', target, toDateText(day), 'Lunch box', true);
    const steps = async () => (await repo.listPlanChecks('h1', day, addDays(day, 1))).map((c) => c.step);
    expect(await steps()).toEqual(['Daycare bag', 'Lunch box']);
    expect(await repo.listPlanChecks('h1', addDays(day, 1), addDays(day, 2))).toEqual([]);
    await repo.setPlanCheck('h1', target, toDateText(day), 'Daycare bag', false);
    expect(await steps()).toEqual(['Lunch box']);
    await repo.deleteEvent('e1');
    expect(await steps()).toEqual([]);
  });
});
