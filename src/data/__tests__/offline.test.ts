import { cacheBuster, deserialiseCache, offlineMessage, serialiseCache, shouldPersistQuery } from '../offline';

describe('offline mode', () => {
  it('saves only loaded data', () => {
    expect(shouldPersistQuery({ queryKey: ['members', 'h'], state: { status: 'success' } })).toBe(true);
    expect(shouldPersistQuery({ queryKey: ['members', 'h'], state: { status: 'error' } })).toBe(false);
    expect(shouldPersistQuery({ queryKey: ['members', 'h'], state: { status: 'pending' } })).toBe(false);
    expect(shouldPersistQuery({ queryKey: ['phone', 'events'], state: { status: 'success' } })).toBe(false);
  });

  it('keeps each sign-in’s saved data apart', () => {
    expect(cacheBuster('a')).not.toBe(cacheBuster('b'));
    expect(cacheBuster(null)).toBe('4:signed-out');
  });

  it('brings maps and sets back as they were saved', () => {
    const saved = {
      rates: new Map([['job', [{ kind: 'sunday', multiplier: 2 }]]]),
      holidays: new Set(['2026-12-25']),
      nested: new Map([['a', new Set([1])]]),
      empty: new Map(),
      plain: [{ id: 'a', note: null }],
    };
    expect(deserialiseCache(serialiseCache(saved))).toEqual(saved);
  });

  it('explains what is happening', () => {
    expect(offlineMessage(true, 0)).toBeNull();
    expect(offlineMessage(true, 2)).toBe('Sending 2 changes…');
    expect(offlineMessage(false, 0)).toMatch(/last saved on this phone/);
    expect(offlineMessage(false, 1)).toMatch(/^You're offline\. 1 change will send/);
  });
});
