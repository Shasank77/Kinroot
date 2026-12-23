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
    const id = await repo.createHousehold({ name: 'Home', displayName: 'Ana', timeZone: 'Australia/Sydney', state: 'NSW' });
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
    expect(events.length).toBeGreaterThanOrEqual(4);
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
