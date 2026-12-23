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
