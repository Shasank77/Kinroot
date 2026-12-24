import type { QueryClient } from '@tanstack/react-query';

import { tell } from './confirm';
import { leaveQueuedForm } from './leaveForm';

/** Put on a save or delete made from a form, so the form closes when the change has to wait for a connection. */
export const FROM_FORM = { fromForm: true };

/**
 * A change made offline waits until the connection is back. Its form would
 * show a spinner until then, so this closes it, says what is happening, and
 * speaks up if the save fails later, when the form can no longer show it.
 * Returns a function that stops watching.
 */
export function watchOfflineSaves(client: QueryClient): () => void {
  const cache = client.getMutationCache();
  const left = new Set<number>();
  const stop = cache.subscribe((event) => {
    if (event.type !== 'updated' || !event.mutation.meta?.fromForm) return;
    const { mutation, action } = event;
    if (action.type === 'pending' && action.isPaused && !left.has(mutation.mutationId)) {
      left.add(mutation.mutationId);
      leaveQueuedForm();
    } else if (action.type === 'success') {
      left.delete(mutation.mutationId);
    } else if (action.type === 'error' && left.delete(mutation.mutationId)) {
      const reason = action.error instanceof Error ? action.error.message : 'Something went wrong.';
      tell("A change you made offline wasn't saved", `${reason} Please make the change again.`);
    }
  });

  // Closing the browser tab would lose changes that are still waiting.
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (cache.getAll().some((m) => m.state.isPaused)) event.preventDefault();
  };
  const web = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
  if (web) window.addEventListener('beforeunload', beforeUnload);
  return () => {
    stop();
    if (web) window.removeEventListener('beforeunload', beforeUnload);
  };
}
