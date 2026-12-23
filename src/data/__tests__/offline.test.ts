import { cacheBuster, offlineMessage, shouldPersistQuery } from '../offline';

describe('offline mode', () => {
  it('saves only loaded data', () => {
    expect(shouldPersistQuery({ queryKey: ['members', 'h'], state: { status: 'success' } })).toBe(true);
    expect(shouldPersistQuery({ queryKey: ['members', 'h'], state: { status: 'error' } })).toBe(false);
    expect(shouldPersistQuery({ queryKey: ['members', 'h'], state: { status: 'pending' } })).toBe(false);
    expect(shouldPersistQuery({ queryKey: ['phone', 'events'], state: { status: 'success' } })).toBe(false);
  });

  it('keeps each sign-in’s saved data apart', () => {
    expect(cacheBuster('a')).not.toBe(cacheBuster('b'));
    expect(cacheBuster(null)).toBe('2:signed-out');
  });

  it('explains what is happening', () => {
    expect(offlineMessage(true, 0)).toBeNull();
    expect(offlineMessage(true, 2)).toBe('Sending 2 changes…');
    expect(offlineMessage(false, 0)).toMatch(/last saved on this phone/);
    expect(offlineMessage(false, 1)).toMatch(/^You're offline\. 1 change will send/);
  });
});
