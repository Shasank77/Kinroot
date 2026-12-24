import { inviteMessage } from '../inviteMessage';

test('the message says where to go and gives the code', () => {
  const text = inviteMessage({ code: 'AB12CD34', email: null, webAddress: 'https://kinroot.example' });
  expect(text).toBe(
    [
      'Join our household on Kinroot.',
      '1. Open https://kinroot.example',
      '2. On an iPhone, tap Share, then Add to Home Screen, and open Kinroot from its icon.',
      '3. Tap "I have an invitation code" and enter AB12CD34',
    ].join('\n'),
  );
});

test('an invite for one address says which, and the phone app needs no web address', () => {
  const text = inviteMessage({ code: 'AB12CD34', email: 'mum@example.com', webAddress: null });
  expect(text).toContain('1. Open the Kinroot app.');
  expect(text).toContain('3. Sign up with mum@example.com');
  expect(text).not.toContain('Home Screen');
});
