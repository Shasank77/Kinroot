import { ACCESS_PRESETS } from '../access';
import { tourSteps } from '../tour';

const tabs = (...args: Parameters<typeof tourSteps>) => tourSteps(...args).map((s) => s.tab);

describe('quick tour', () => {
  it('covers every tab for the primary account holder', () => {
    const me = { kind: 'adult' as const, permissions: ACCESS_PRESETS.full };
    expect(tabs(me, true)).toEqual(['index', 'work', 'family', 'health', 'me']);
    expect(tourSteps(me, true).at(-1)?.text).toContain('Manage users');
  });

  it('leaves out tabs the person has no access to', () => {
    const me = { kind: 'adult' as const, permissions: { ...ACCESS_PRESETS.family, workTimes: 'none' as const } };
    expect(tabs(me, false)).toEqual(['index', 'family', 'health', 'me']);
    expect(tourSteps(me, false).at(-1)?.text).not.toContain('Manage users');
  });

  it('skips work for teens and talks about challenges', () => {
    const steps = tourSteps({ kind: 'teen', permissions: ACCESS_PRESETS.family }, false);
    expect(steps.map((s) => s.tab)).not.toContain('work');
    expect(steps.find((s) => s.tab === 'health')?.title).toMatch(/challenges/);
  });
});
