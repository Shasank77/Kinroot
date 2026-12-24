import { useState } from 'react';

import type { FormSource } from '@/domain/editing';

/**
 * What a form holds while someone fills it in. A form can open with a copy
 * saved on the device, or stay open while someone else saves, so until the
 * person changes something it follows the newest version. After that it keeps
 * what they typed, and `source` says which version they started from.
 */
export function useDraft<Draft>(initial: Draft, version?: string) {
  const [state, setState] = useState({ draft: initial, source: { values: initial, version } as FormSource<Draft> });
  if (version !== state.source.version && JSON.stringify(state.draft) === JSON.stringify(state.source.values)) {
    setState({ draft: initial, source: { values: initial, version } });
  }
  const setDraft = (next: (draft: Draft) => Draft) => setState((s) => ({ ...s, draft: next(s.draft) }));
  return { draft: state.draft, setDraft, source: state.source };
}
