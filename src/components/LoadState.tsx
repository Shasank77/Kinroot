import { AppText, ErrorText, LoadingRows } from '@/components/ui';
import { errorText } from '@/data/hooks';

/** What a list needs to say why it has nothing to show. A query fits. */
export interface Loading {
  data: unknown;
  error: unknown;
  fetchStatus: 'fetching' | 'paused' | 'idle';
}

/** Why a card has no list yet: loading, offline or failed. Nothing once it has loaded, so an empty list is really empty. */
export function LoadState({ of }: { of: Loading[] }) {
  const missing = of.filter((query) => query.data === undefined);
  if (missing.length === 0) return null;
  const failed = missing.find((query) => query.error);
  if (failed) return <ErrorText variant="body">{errorText(failed.error)}</ErrorText>;
  const offline = missing.some((query) => query.fetchStatus === 'paused');
  return offline ? <AppText muted>This shows when you’re back online.</AppText> : <LoadingRows />;
}
