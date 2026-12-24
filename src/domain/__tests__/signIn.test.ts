import { cleanCode, isCompleteCode, parsePendingSetup, parseSentCode, PENDING_SETUP_MAX_AGE, SENT_CODE_MAX_AGE, sendCodeMessage } from '../signIn';

describe('sendCodeMessage', () => {
  it('points people without an account to the sign-up page', () => {
    expect(sendCodeMessage('otp_disabled', false)).toContain('create an account');
    expect(sendCodeMessage('otp_disabled', true)).not.toContain('create an account');
  });

  it('asks people to wait when too many codes were sent', () => {
    expect(sendCodeMessage('over_email_send_rate_limit', true)).toContain('Wait a minute');
  });

  it('has wording for anything else', () => {
    expect(sendCodeMessage(undefined, false)).toContain('could not send');
  });
});

describe('emailed codes', () => {
  it('accepts every length Supabase can be set to send', () => {
    expect(isCompleteCode(cleanCode('123456'))).toBe(true);
    expect(isCompleteCode(cleanCode('12345678'))).toBe(true);
    expect(cleanCode('1234567890')).toBe('1234567890');
  });

  it('waits for enough digits, and ignores spaces from a paste', () => {
    expect(isCompleteCode(cleanCode('12345'))).toBe(false);
    expect(cleanCode(' 1234 5678\n')).toBe('12345678');
  });
});

describe('parsePendingSetup', () => {
  const saved = JSON.stringify({ email: 'Sam@example.com', displayName: 'Sam', inviteCode: 'ab12cd34', savedAt: 1000 });

  it('gives the details back to the person who typed them', () => {
    expect(parsePendingSetup(saved, 'sam@example.com', 2000)).toMatchObject({ displayName: 'Sam', inviteCode: 'AB12CD34' });
  });

  it('ignores details from someone else, old ones and broken ones', () => {
    expect(parsePendingSetup(saved, 'priya@example.com', 2000)).toBeNull();
    expect(parsePendingSetup(saved, 'sam@example.com', 1001 + PENDING_SETUP_MAX_AGE)).toBeNull();
    expect(parsePendingSetup(saved, undefined, 2000)).toBeNull();
    expect(parsePendingSetup('{oops', 'sam@example.com', 2000)).toBeNull();
    expect(parsePendingSetup('null', 'sam@example.com', 2000)).toBeNull();
    expect(parsePendingSetup(null, 'sam@example.com', 2000)).toBeNull();
  });
});

describe('parseSentCode', () => {
  const saved = JSON.stringify({ page: 'join', email: 'sam@example.com', sentAt: 1000 });

  it('brings back the code page after a restart', () => {
    expect(parseSentCode(saved, 2000)).toEqual({ page: 'join', email: 'sam@example.com', sentAt: 1000 });
  });

  it('ignores codes that have run out, unknown pages and broken details', () => {
    expect(parseSentCode(saved, 1001 + SENT_CODE_MAX_AGE)).toBeNull();
    expect(parseSentCode(saved.replace('join', 'https://elsewhere.example'), 2000)).toBeNull();
    expect(parseSentCode('{oops', 2000)).toBeNull();
    expect(parseSentCode(null, 2000)).toBeNull();
  });
});
