import { friendly, toMember, toRateRule } from '../supabaseRepo';

describe('supabase mapping', () => {
  it('maps a database row to a member', () => {
    expect(
      toMember({
        id: 'a',
        household_id: 'h',
        user_id: null,
        name: 'Mia',
        kind: 'kid',
        colour: '#F59E0B',
        birthday: '2023-04-09',
        brief_time: '06:00:00',
        brief_enabled: true,
        evening_brief_time: '19:30:00',
      }),
    ).toEqual({
      id: 'a',
      householdId: 'h',
      userId: null,
      name: 'Mia',
      kind: 'kid',
      colour: '#F59E0B',
      birthday: '2023-04-09',
      briefTime: '06:00',
      briefEnabled: true,
      eveningBriefTime: '19:30',
    });
  });

  it('explains plan limits and permission errors in plain words', () => {
    expect(friendly({ code: '23514', message: 'This plan allows up to 3 dependents' }).message).toBe(
      'This plan allows up to 3 dependents. Plus and Pro allow more.',
    );
    expect(friendly({ code: '42501', message: 'new row violates row-level security' }).message).toMatch(/Only adults/);
    expect(friendly({ code: 'XX000', message: 'boom' }).message).toMatch(/try again/);
  });
});

describe('rate rule mapping', () => {
  it('turns database numbers and times into a rate rule', () => {
    expect(
      toRateRule({
        job_id: 'j',
        kind: 'night',
        multiplier: '1.15',
        fixed_rate: null,
        night_start: '22:00:00',
        night_end: '06:00:00',
        overtime_after_hours: null,
      }),
    ).toEqual({ kind: 'night', multiplier: 1.15, fixedRate: null, nightStart: '22:00', nightEnd: '06:00', overtimeAfterHours: null });
  });
});
