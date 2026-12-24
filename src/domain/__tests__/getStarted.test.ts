import { ACCESS_PRESETS } from '../access';
import { NO_START_CHOICES, parseStartChoices, startSteps, visibleStartSteps, type StartFacts } from '../getStarted';

const fresh: StartFacts = {
  me: { kind: 'adult', permissions: ACCESS_PRESETS.full, briefEnabled: true },
  isPrimary: true,
  memberCount: 1,
  jobCount: 0,
  hasWork: false,
  hasEvent: false,
  notificationsAllowed: false,
};
const ids = (facts: StartFacts) => startSteps(facts).map((s) => s.id);

describe('get started', () => {
  it('lists everything for a new household', () => {
    expect(ids(fresh)).toEqual(['family', 'work', 'event', 'brief']);
    expect(startSteps(fresh).every((s) => !s.done)).toBe(true);
  });

  it('only offers what the person can do', () => {
    const teen = { kind: 'teen' as const, permissions: ACCESS_PRESETS.family, briefEnabled: true };
    expect(ids({ ...fresh, me: teen, isPrimary: false })).toEqual(['brief']);
    expect(ids({ ...fresh, notificationsAllowed: null })).not.toContain('brief');
  });

  it('asks for a shift after the job, and is done after both', () => {
    const step = (facts: StartFacts) => startSteps(facts).find((s) => s.id === 'work');
    expect(step({ ...fresh, jobCount: 1 })).toMatchObject({ title: 'Add your next shift', done: false });
    expect(step({ ...fresh, jobCount: 1, hasWork: true })?.done).toBe(true);
  });

  it('counts a brief that was turned off as done', () => {
    const step = startSteps({ ...fresh, me: { ...fresh.me, briefEnabled: false } }).find((s) => s.id === 'brief');
    expect(step?.done).toBe(true);
  });

  it('goes away once each step is done or skipped, or when hidden', () => {
    const steps = startSteps({ ...fresh, memberCount: 2 });
    expect(visibleStartSteps(steps, NO_START_CHOICES)).toHaveLength(4);
    expect(visibleStartSteps(steps, { hidden: false, skipped: ['work'] })).toHaveLength(3);
    expect(visibleStartSteps(steps, { hidden: false, skipped: ['work', 'event', 'brief'] })).toEqual([]);
    expect(visibleStartSteps(steps, { hidden: true, skipped: [] })).toEqual([]);
  });

  it('reads saved choices, and starts again from anything broken', () => {
    expect(parseStartChoices('{"hidden":true,"skipped":["event"]}')).toEqual({ hidden: true, skipped: ['event'] });
    expect(parseStartChoices('nope')).toEqual(NO_START_CHOICES);
    expect(parseStartChoices('null')).toEqual(NO_START_CHOICES);
  });
});
