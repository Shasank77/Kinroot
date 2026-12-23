import { canManage, defaultInviteAccess, isPrimaryHolder, normaliseEmail } from '../access';

describe('access', () => {
  it('lets only full access manage', () => {
    expect(canManage({ access: 'full' })).toBe(true);
    expect(canManage({ access: 'family' })).toBe(false);
    expect(canManage(undefined)).toBe(false);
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
