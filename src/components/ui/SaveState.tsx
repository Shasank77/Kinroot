import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { ErrorText } from './ErrorText';

interface SaveStateProps {
  saving: boolean;
  saved: boolean;
  waiting: boolean;
  error: string | undefined;
}

/** Under settings that save by themselves. */
export function SaveState({ saving, saved, waiting, error }: SaveStateProps) {
  const theme = useTheme();
  if (error) return <ErrorText variant="body">{error}</ErrorText>;
  return (
    <AppText variant="caption" aria-live="polite" muted={!saved} colour={saved ? theme.colours.primary : undefined}>
      {waiting ? 'You’re offline. This saves when you’re back online.' : saving ? 'Saving…' : saved ? 'Saved' : 'Changes save by themselves.'}
    </AppText>
  );
}
