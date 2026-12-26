import { AuthRetryableFetchError, AuthSessionMissingError } from '@supabase/supabase-js';

import { createSupabaseRepo, friendly, toMember, toRateRule, toRegularShift } from '../supabaseRepo';
import { ChangedError } from '../types';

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
        emoji: '🦊',
        birthday: '2023-04-09',
        brief_time: '06:00:00',
        brief_enabled: true,
        evening_brief_time: '19:30:00',
        reminders_enabled: true,
        reminder_minutes: 20,
        access: 'family',
        can_people: 'view',
        can_calendar: 'edit',
        can_schedules: 'own',
        can_routines: 'none',
        can_tasks: 'own',
        can_shopping: 'edit',
        can_work_times: 'view',
      }),
    ).toEqual({
      id: 'a',
      householdId: 'h',
      userId: null,
      name: 'Mia',
      kind: 'kid',
      colour: '#F59E0B',
      emoji: '🦊',
      birthday: '2023-04-09',
      briefTime: '06:00',
      briefEnabled: true,
      eveningBriefTime: '19:30',
      remindersEnabled: true,
      reminderMinutes: 20,
      access: 'family',
      permissions: { people: 'view', calendar: 'edit', schedules: 'own', routines: 'none', tasks: 'own', shopping: 'edit', workTimes: 'view' },
    });
  });

  it('maps a rotating roster, with day shifts in the row’s own times', () => {
    const row = {
      id: 'r', job_id: 'j', member_id: 'm', kind: 'shift' as const, days_of_week: [0, 1, 2, 3, 4, 5, 6], every_weeks: 1,
      starts_on: '2026-12-28', ends_on: null, start_time: '07:00:00', end_time: '19:00:00', break_minutes: 30, public_holidays: 'work' as const, skipped: ['2027-01-03'],
      roster: 'DDNNOOOO', afternoon_start: null, afternoon_end: null, night_start: '19:00:00', night_end: '07:00:00',
    };
    expect(toRegularShift(row).roster).toEqual({ cycle: 'DDNNOOOO', times: { D: { start: '07:00', end: '19:00' }, N: { start: '19:00', end: '07:00' } } });
    expect(toRegularShift(row).skipped).toEqual(['2027-01-03']);
    expect(toRegularShift({ ...row, roster: null }).roster).toBeNull();
  });

  it('explains plan limits and permission errors in plain words', () => {
    expect(friendly({ code: '23514', message: 'This plan allows up to 3 dependents' }).message).toBe(
      'This plan allows up to 3 dependents. Plus and Pro allow more.',
    );
    expect(friendly({ code: '42501', message: 'new row violates row-level security' }).message).toMatch(/permission/);
    expect(friendly({ code: 'XX000', message: 'boom' }).message).toMatch(/try again/);
  });

  it('shows the messages Kinroot\'s own database checks write, and hides raw Postgres errors', () => {
    expect(friendly({ code: '23514', message: 'You have already used a promo code' }).message).toBe('You have already used a promo code');
    expect(friendly({ code: '23514', message: 'Too many tries today. Try again tomorrow.' }).message).toBe('Too many tries today. Try again tomorrow.');
    expect(friendly({ code: '42501', message: 'Only the primary account holder can change access' }).message).toBe(
      'Only the primary account holder can change access',
    );
    expect(friendly({ code: '23505', message: 'You are already in the household this invite code is for' }).message).toBe(
      'You are already in the household this invite code is for',
    );
    expect(friendly({ code: '54000', message: 'Too many wrong tries with an invite code today. Try again tomorrow.' }).message).toMatch(/Too many/);
    expect(friendly({ code: '23505', message: 'duplicate key value violates unique constraint "x"' }).message).toMatch(/try again/);
    expect(friendly({ code: '23514', message: 'new row for relation "tasks" violates check constraint "x"' }).message).toBe(
      'Check the details and try again.',
    );
    expect(friendly({ code: '42501', message: 'permission denied for table members' }).message).toMatch(/Manage users/);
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
        shift_ends_after: null,
        shift_ends_by: null,
      }),
    ).toEqual({ kind: 'night', multiplier: 1.15, fixedRate: null, nightStart: '22:00', nightEnd: '06:00', overtimeAfterHours: null, shiftEndsAfter: null, shiftEndsBy: null });
  });
});

describe('account deletion', () => {
  function fakeClient(rows: unknown[] = []) {
    const calls: string[] = [];
    const client = {
      rpc: jest.fn(async (name: string) => {
        calls.push(name);
        return { data: name === 'account_deletion_preview' ? rows : null, error: null };
      }),
      auth: {
        signOut: jest.fn(async (options: { scope: string }) => {
          calls.push(`signOut:${options.scope}`);
          return { error: null };
        }),
      },
    };
    return { client, calls };
  }

  it('maps the preview rows', async () => {
    const { client } = fakeClient([
      { household_id: 'h', household_name: 'Home', deletes_household: true, other_adults: 0, teens_with_login: 1, dependents: 2 },
    ]);
    const repo = createSupabaseRepo(client as never);
    await expect(repo.accountDeletionPreview()).resolves.toEqual([
      { householdId: 'h', householdName: 'Home', deletesHousehold: true, otherAdults: 0, teensWithLogin: 1, dependents: 2 },
    ]);
  });

  it('deletes on the server, then clears the session on this device', async () => {
    const { client, calls } = fakeClient();
    await createSupabaseRepo(client as never).deleteMyAccount();
    expect(calls).toEqual(['delete_my_account', 'signOut:local']);
  });
});

describe('joining with an invite code', () => {
  const answering = (answer: unknown) => createSupabaseRepo({ rpc: async () => answer } as never).joinHousehold('abcd2345', 'Sam');

  it('says so when the code does not work', async () => {
    await expect(answering({ data: null, error: null })).rejects.toThrow('not valid or has expired');
  });

  it('passes on that there were too many tries', async () => {
    const message = 'Too many wrong tries with an invite code today. Try again tomorrow.';
    await expect(answering({ data: null, error: { code: '54000', message } })).rejects.toThrow(message);
  });
});

describe('subscription', () => {
  function clientReturning(row: unknown) {
    const query = { select: () => query, in: () => query, maybeSingle: async () => ({ data: row, error: null }) };
    return { from: () => query } as unknown as Parameters<typeof createSupabaseRepo>[0];
  }

  it('is null when nothing is paid for', async () => {
    expect(await createSupabaseRepo(clientReturning(null)).mySubscription()).toBeNull();
  });

  it('shows when a trial ends', async () => {
    const row = { plan: 'plus', status: 'trialing', trial_ends_at: '2027-02-08T00:00:00Z', current_period_ends_at: null };
    expect(await createSupabaseRepo(clientReturning(row)).mySubscription()).toEqual({
      plan: 'plus',
      status: 'trialing',
      endsAt: '2027-02-08T00:00:00Z',
    });
  });
});

describe('loading the household', () => {
  const withAuthError = (error: Error) =>
    createSupabaseRepo({ auth: { getUser: async () => ({ data: { user: null }, error }) } } as never);

  it('fails when the sign-in can’t be checked, so nobody is sent to set up a second household', async () => {
    await expect(withAuthError(new AuthRetryableFetchError('Failed to fetch', 0)).myHousehold()).rejects.toThrow(/try again/);
  });

  it('is null when nobody is signed in', async () => {
    await expect(withAuthError(new AuthSessionMissingError()).myHousehold()).resolves.toBeNull();
  });
});

describe('saving a change to an event', () => {
  const row = { id: 'e1', household_id: 'h', title: 'Now', type: 'event', starts_at: 'x', ends_at: null, all_day: false, repeat_rule: null, member_ids: [], remind_days_before: 0, remind: null, remind_minutes: null };
  const input = { title: 'Mine', type: 'event', startsAt: 'x', endsAt: null, allDay: false, repeatRule: null, memberIds: [], remindDaysBefore: 0 } as const;

  /** An events table with one row last changed at `version`, or none. */
  function repoWith(version: string | null) {
    const from = () => {
      let updating = false;
      let matches = version !== null;
      const query = {
        update: () => ((updating = true), query),
        select: () => query,
        eq: (column: string, value: string) => {
          if (column === 'updated_at' && value !== version) matches = false;
          return query;
        },
        maybeSingle: async () => ({ data: matches ? { ...row, title: updating ? 'Mine' : 'Now', updated_at: version } : null, error: null }),
      };
      return query;
    };
    return createSupabaseRepo({ from } as never);
  }
  const update = (repo: ReturnType<typeof repoWith>, seen?: string) => repo.updateEvent('e1', { ...input, memberIds: [] }, seen);

  it('saves when nobody changed it since', async () => {
    await expect(update(repoWith('v1'), 'v1')).resolves.toMatchObject({ title: 'Mine' });
  });

  it('stops, with what is saved now, when someone did', async () => {
    const error = await update(repoWith('v2'), 'v1').catch((e) => e);
    expect(error).toBeInstanceOf(ChangedError);
    expect(error.latest).toMatchObject({ title: 'Now', updatedAt: 'v2' });
  });

  it('replaces their change when the person chose to', async () => {
    await expect(update(repoWith('v2'))).resolves.toMatchObject({ title: 'Mine' });
  });

  it('says when it was deleted', async () => {
    await expect(update(repoWith(null), 'v1')).rejects.toThrow('deleted');
  });
});
