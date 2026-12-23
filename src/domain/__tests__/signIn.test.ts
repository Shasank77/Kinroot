import { parsePendingSetup, PENDING_SETUP_MAX_AGE, sendCodeMessage } from '../signIn';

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
