import { readFileSync } from 'fs';
import { join } from 'path';

import {
  ACCESS_ORDER,
  ACCESS_PRESETS,
  can,
  canGiveAccess,
  canTickStep,
  defaultInviteAccess,
  describePermissions,
  isPrimaryHolder,
  levelsFor,
  matchingAccess,
  normaliseEmail,
  PERMISSION_AREAS,
  visibleTabs,
  type Permissions,
} from '../access';

describe('access', () => {
  it('includes the levels below', () => {
    const me = { permissions: { ...ACCESS_PRESETS.family, calendar: 'edit' as const, routines: 'none' as const } };
    expect(can(me, 'calendar', 'edit')).toBe(true);
    expect(can(me, 'calendar', 'view')).toBe(true);
    expect(can(me, 'schedules', 'view')).toBe(true);
    expect(can(me, 'schedules', 'edit')).toBe(false);
    expect(can(me, 'routines', 'own')).toBe(false);
    expect(can(undefined, 'calendar', 'own')).toBe(false);
  });

  it('lets people tick their own steps and ones they help with', () => {
    const member = (level: 'none' | 'view' | 'edit') => ({ id: 'leo', permissions: { ...ACCESS_PRESETS.family, routines: level } });
    const mias = { memberId: 'mia' };
    expect(canTickStep(member('view'), mias, { helperMemberId: 'leo' })).toBe(true);
    expect(canTickStep(member('view'), { memberId: 'leo' }, { helperMemberId: null })).toBe(true);
    expect(canTickStep(member('view'), mias, { helperMemberId: 'sam' })).toBe(false);
    expect(canTickStep(member('edit'), mias, { helperMemberId: 'sam' })).toBe(true);
    expect(canTickStep(member('none'), mias, { helperMemberId: 'leo' })).toBe(false);
  });

  it('recognises starting points and describes a mix', () => {
    for (const access of ACCESS_ORDER) expect(matchingAccess(ACCESS_PRESETS[access])).toBe(access);
    const mix = { ...ACCESS_PRESETS.family, calendar: 'edit' as const, routines: 'none' as const };
    expect(matchingAccess(mix)).toBeNull();
    expect(describePermissions(mix)).toBe('Custom · edits calendar, shopping list · no routines');
    expect(describePermissions(ACCESS_PRESETS.own)).toBe('Own items');
  });

  it('never lets an invite give more than the sender has', () => {
    const helper = { permissions: { ...ACCESS_PRESETS.full, shopping: 'none' as const } };
    expect(canGiveAccess(helper, true, 'full')).toBe(true);
    expect(canGiveAccess(helper, false, 'family')).toBe(false);
    expect(canGiveAccess({ permissions: ACCESS_PRESETS.full }, false, 'family')).toBe(true);
    expect(canGiveAccess({ permissions: ACCESS_PRESETS.full }, false, 'full')).toBe(false);
    expect(canGiveAccess({ permissions: ACCESS_PRESETS.family }, false, 'own')).toBe(false);
  });

  it('matches the starting points in the database', () => {
    const sql = readFileSync(join(__dirname, '../../../supabase/migrations/20261223110000_member_permissions.sql'), 'utf8');
    for (const access of ACCESS_ORDER) {
      const p = ACCESS_PRESETS[access];
      const row = [access, p.people, p.calendar, p.schedules, p.routines, p.tasks, p.shopping, p.workTimes].map((v) => `'${v}'`).join(', ');
      expect(sql).toContain(`(${row})`);
      for (const info of PERMISSION_AREAS) expect(levelsFor(info)).toContain(p[info.area]);
    }
  });

  it('knows the primary holder', () => {
    expect(isPrimaryHolder({ primaryUserId: 'u1' }, { userId: 'u1' })).toBe(true);
    expect(isPrimaryHolder({ primaryUserId: 'u1' }, { userId: 'u2' })).toBe(false);
    expect(isPrimaryHolder({ primaryUserId: 'u1' }, { userId: null })).toBe(false);
  });

  it('starts invites at full only for adults invited by the primary holder', () => {
    expect(defaultInviteAccess('adult', true)).toBe('full');
    expect(defaultInviteAccess('adult', false)).toBe('family');
    expect(defaultInviteAccess('teen', true)).toBe('family');
  });

  it('cleans up email addresses', () => {
    expect(normaliseEmail('  Quinn@Example.com ')).toBe('quinn@example.com');
    expect(normaliseEmail('not an email')).toBeNull();
    expect(normaliseEmail('a@b')).toBeNull();
  });
});

describe('visibleTabs', () => {
  const person = (overrides: Partial<Permissions> = {}) => ({ kind: 'adult' as const, permissions: { ...ACCESS_PRESETS.own, ...overrides } });

  it('shows Health to everyone, because challenges are for the whole household', () => {
    expect([...visibleTabs(person(), false)]).toEqual(['index', 'work', 'family', 'health', 'me']);
  });

  it('hides Work for teens, because tracking work is for adults', () => {
    expect(visibleTabs({ ...person(), kind: 'teen' }, false).has('work')).toBe(false);
  });

  it('hides Work for someone given no work times', () => {
    expect(visibleTabs(person({ workTimes: 'none' }), false).has('work')).toBe(false);
  });

  it('hides Family when they see no calendar, activities, routines or shopping', () => {
    const none = person({ calendar: 'none', schedules: 'none', routines: 'none', shopping: 'none' });
    expect(visibleTabs(none, false).has('family')).toBe(false);
    expect(visibleTabs(person({ calendar: 'none', schedules: 'none', routines: 'none' }), false).has('family')).toBe(true);
  });

  it('always shows Today, Health and Me, and every tab to the primary account holder', () => {
    const none = person({ workTimes: 'none', calendar: 'none', schedules: 'none', routines: 'none', shopping: 'none' });
    expect([...visibleTabs(none, false)]).toEqual(['index', 'health', 'me']);
    expect([...visibleTabs(none, true)]).toEqual(['index', 'work', 'family', 'health', 'me']);
  });
});
