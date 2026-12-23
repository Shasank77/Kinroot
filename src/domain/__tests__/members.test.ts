import { canEditItem, isDependent, MEMBER_KINDS } from '../members';

describe('members', () => {
  it('counts everyone but adults as a dependent', () => {
    expect(isDependent('adult')).toBe(false);
    expect(isDependent('teen')).toBe(true);
    expect(isDependent('pet')).toBe(true);
  });

  it('lets only adults and teens log in', () => {
    const withLogin = MEMBER_KINDS.filter((k) => k.canLogIn).map((k) => k.kind);
    expect(withLogin).toEqual(['adult', 'teen']);
  });

  it('lets adults edit anything and teens only their own items', () => {
    expect(canEditItem('adult', 'a1', 'k1')).toBe(true);
    expect(canEditItem('teen', 't1', 't1')).toBe(true);
    expect(canEditItem('teen', 't1', 'k1')).toBe(false);
    expect(canEditItem('kid', 'k1', 'k1')).toBe(false);
  });
});
