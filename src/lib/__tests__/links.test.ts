import { DELETE_ACCOUNT_URL, PRIVACY_POLICY_URL } from '../links';

describe('Kinroot pages', () => {
  it('point to the Gurk Studio site over https', () => {
    for (const url of [PRIVACY_POLICY_URL, DELETE_ACCOUNT_URL]) {
      expect(new URL(url).protocol).toBe('https:');
      expect(new URL(url).hostname).toBe('gurkstudio.com.au');
    }
  });
});
