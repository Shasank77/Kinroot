import { onlineManager } from '@tanstack/react-query';

import { confirm } from './confirm';
import { finishForm } from './leaveForm';
import { showNotice } from './notice';

interface Deleting {
  /** What it's called, such as "Dentist". */
  name: string;
  /** Asks first, for something that goes for more than one day. Leave out when Undo is enough. */
  ask?: string;
  remove: { mutate(id: string, options: { onSuccess(): void }): void };
  id: string;
  /** Makes it again. Leave out when it can't be made the same, and it asks first. */
  restore?: () => Promise<unknown>;
}

/** Deletes something from its page, and offers Undo for a few seconds. */
export async function deleteWithUndo({ name, ask, remove, id, restore }: Deleting): Promise<void> {
  // A change that waits for a connection closes the page without a chance to undo it.
  const question = ask ?? (restore && onlineManager.isOnline() ? null : 'This can’t be undone.');
  if (question && !(await confirm(`Delete ${name}?`, question, 'Delete'))) return;
  remove.mutate(id, { onSuccess: () => finishForm(`${name} deleted`, restore && { label: 'Undo', onPress: () => bringBack(name, restore) }) });
}

function bringBack(name: string, restore: () => Promise<unknown>) {
  if (!onlineManager.isOnline()) showNotice(`You’re offline. ${name} comes back when you’re online, as long as Kinroot stays open.`);
  restore().then(
    () => showNotice(`${name} is back`),
    (error) => showNotice(`${name} couldn’t be brought back. ${error instanceof Error ? error.message : ''}`.trim()),
  );
}
