import { MutationObserver, onlineManager, QueryClient } from '@tanstack/react-query';

import { tell } from '../confirm';
import { leaveQueuedForm } from '../leaveForm';
import { FROM_FORM, watchOfflineSaves } from '../offlineSaves';

jest.mock('../confirm', () => ({ tell: jest.fn() }));
jest.mock('../leaveForm', () => ({ leaveQueuedForm: jest.fn() }));

describe('saves made offline', () => {
  let client: QueryClient;
  let stop: () => void;
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const start = (save: () => Promise<unknown>, meta?: Record<string, unknown>) => {
    const done = new MutationObserver(client, { mutationFn: save, meta }).mutate().catch(() => undefined);
    return settle().then(() => ({ done }));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    client = new QueryClient();
    client.mount();
    stop = watchOfflineSaves(client);
  });

  afterEach(() => {
    stop();
    client.unmount();
    client.clear();
    onlineManager.setOnline(true);
  });

  it('closes the form once and saves when the connection is back', async () => {
    onlineManager.setOnline(false);
    const save = jest.fn(async () => 'saved');
    const { done } = await start(save, FROM_FORM);
    expect(leaveQueuedForm).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
    onlineManager.setOnline(true);
    await done;
    expect(save).toHaveBeenCalledTimes(1);
    expect(tell).not.toHaveBeenCalled();
  });

  it('says so when a waiting save fails later', async () => {
    onlineManager.setOnline(false);
    const { done } = await start(() => Promise.reject(new Error('You no longer have access.')), FROM_FORM);
    onlineManager.setOnline(true);
    await done;
    expect(tell).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('You no longer have access.'));
  });

  it('leaves forms alone online, and for changes that are not from a form', async () => {
    await (await start(() => Promise.reject(new Error('No')), FROM_FORM)).done;
    onlineManager.setOnline(false);
    await start(async () => 'ticked');
    expect(leaveQueuedForm).not.toHaveBeenCalled();
    expect(tell).not.toHaveBeenCalled();
  });
});
