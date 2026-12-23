import {
  isValidInviteCode,
  nextFreeColour,
  normaliseInviteCode,
  validateBirthday,
  validateDraft,
  validateName,
} from '../memberInput';

const today = new Date(2026, 11, 23);

describe('member input', () => {
  it('needs a name under 60 characters', () => {
    expect(validateName('  ')).toBeDefined();
    expect(validateName('Mia')).toBeUndefined();
    expect(validateName('x'.repeat(61))).toBeDefined();
  });

  it('checks birthdays', () => {
    expect(validateBirthday('', today)).toBeUndefined();
    expect(validateBirthday('2023-04-09', today)).toBeUndefined();
    expect(validateBirthday('09/04/2023', today)).toMatch(/YYYY-MM-DD/);
    expect(validateBirthday('2023-02-30', today)).toMatch(/does not exist/);
    expect(validateBirthday('2027-01-01', today)).toMatch(/future/);
  });

  it('collects every problem in a draft', () => {
    const errors = validateDraft({ name: '', kind: 'kid', colour: 'teal', birthday: 'soon' }, today);
    expect(Object.keys(errors).sort()).toEqual(['birthday', 'colour', 'name']);
    expect(validateDraft({ name: 'Mia', kind: 'kid', colour: '#0F766E', birthday: '' }, today)).toEqual({});
  });

  it('tidies invite codes people type', () => {
    expect(normaliseInviteCode(' ab12 cd34 ')).toBe('AB12CD34');
    expect(isValidInviteCode('ab12-cd34')).toBe(true);
    expect(isValidInviteCode('ab12')).toBe(false);
  });

  it('picks a colour nobody uses yet', () => {
    expect(nextFreeColour([])).toBe('#0F766E');
    expect(nextFreeColour(['#0f766e'])).toBe('#F59E0B');
  });
});
