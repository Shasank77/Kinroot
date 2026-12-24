import type { UseMutationResult } from '@tanstack/react-query';

import { EditConflict } from '@/data/hooks';

import { confirm } from './confirm';

/** Saves an edit. When someone else changed the same parts meanwhile, asks before replacing theirs. */
export function saveEdit<Variables extends { from?: unknown }>(
  save: Pick<UseMutationResult<unknown, Error, Variables>, 'mutate'>,
  edit: Variables,
  onSuccess: () => void,
) {
  save.mutate(edit, {
    onSuccess,
    onError: async (error) => {
      if (!(error instanceof EditConflict)) return;
      const replace = await confirm(
        'Someone else changed this too',
        `${error.message} Save yours anyway? It replaces theirs. To see theirs first, cancel, go back and open this again.`,
        'Save mine',
      );
      if (replace) save.mutate({ ...edit, from: undefined }, { onSuccess });
    },
  });
}
