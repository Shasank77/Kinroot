import { QueryClient } from '@tanstack/react-query';

import { cacheBuster, deserialiseCache, forgetHouseholdWhenRemoved, offlineMessage, serialiseCache, shouldPersistQuery } from '../offline';

describe('offline mode', () => {
  it('saves only loaded data', () => {
    expect(shouldPersistQuery({ queryKey: ['members', 'h'], state: { data: [] } })).toBe(true);
    expect(shouldPersistQuery({ queryKey: ['my-household', 'u'], state: { data: null } })).toBe(true);
    expect(shouldPersistQuery({ queryKey: ['members', 'h'], state: { data: undefined } })).toBe(false);
    expect(shouldPersistQuery({ queryKey: ['phone', 'events'], state: { data: [] } })).toBe(false);
  });

  it('keeps what was saved when loading it again fails', async () => {
    const client = new QueryClient();
    client.setQueryData(['members', 'h'], ['Mia']);
    await client.fetchQuery({ queryKey: ['members', 'h'], queryFn: () => Promise.reject(new Error('offline')), retry: false }).catch(() => undefined);
    const query = client.getQueryCache().find({ queryKey: ['members', 'h'] })!;
    expect(query.state.status).toBe('error');
    expect(shouldPersistQuery(query)).toBe(true);
    client.clear();
  });

  it('keeps each sign-in’s saved data apart', () => {
    expect(cacheBuster('a')).not.toBe(cacheBuster('b'));
    expect(cacheBuster(null)).toBe('4:signed-out');
  });

  it('forgets the household when the person is removed from it, and keeps their plan', async () => {
    const client = new QueryClient();
    const onRemoved = jest.fn();
    const stop = forgetHouseholdWhenRemoved(client, onRemoved);
    client.setQueryData(['my-household', 'u'], { household: { id: 'h' } });
    client.setQueryData(['events', 'h'], ['Dinner']);
    client.setQueryData(['plan'], 'pro');
    expect(client.getQueryData(['events', 'h'])).toEqual(['Dinner']);
    client.setQueryData(['my-household', 'u'], null);
    expect(client.getQueryData(['events', 'h'])).toBeUndefined();
    expect(client.getQueryData(['plan'])).toBe('pro');
    expect(onRemoved).toHaveBeenCalledTimes(1);
    stop();
    client.clear();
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
    expect(offlineMessage(false, 1)).toMatch(/^You’re offline\. 1 change will send/);
  });
});
