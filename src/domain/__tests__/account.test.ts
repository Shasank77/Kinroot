import { deletionMessage, leaveMessage, type DeletionPreview } from '../account';

const base: DeletionPreview = {
  householdId: 'h1',
  householdName: 'Home',
  deletesHousehold: false,
  otherAdults: 1,
  teensWithLogin: 0,
  dependents: 2,
};

describe('deletionMessage', () => {
  it('says the household stays when another adult is in it', () => {
    const text = deletionMessage([base]);
    expect(text).toContain('can’t be undone');
    expect(text).toContain('Home stays for the other adult');
    expect(text).not.toContain('whole household');
  });

  it('warns the last adult that dependents go too', () => {
    const text = deletionMessage([{ ...base, deletesHousehold: true, otherAdults: 0, dependents: 1 }]);
    expect(text).toContain('last adult in Home');
    expect(text).toContain('including 1 dependent.');
    expect(text).not.toContain('Teens lose access');
  });

  it('warns about teens with their own sign-in', () => {
    const text = deletionMessage([{ ...base, deletesHousehold: true, otherAdults: 0, dependents: 0, teensWithLogin: 2 }]);
    expect(text).toContain('including 2 teens with their own sign-in.');
    expect(text).toContain('Teens lose access to the household');
  });

  it('works with no household', () => {
    expect(deletionMessage([])).toContain('deleted straight away');
  });
});

describe('leaveMessage', () => {
  it('says the household stays, and that jobs come along', () => {
    const text = leaveMessage(base, false);
    expect(text).toContain('Home stays for everyone else');
    expect(text).toContain('come along when you join or start another');
    expect(text).not.toContain('primary');
    expect(leaveMessage(base, true)).toContain('another adult takes over');
  });

  it('warns the last adult that everything goes', () => {
    const text = leaveMessage({ ...base, deletesHousehold: true, otherAdults: 0 }, true);
    expect(text).toContain('whole household is deleted, including 2 dependents and everything you planned');
    expect(text).not.toContain('takes over');
  });
});
