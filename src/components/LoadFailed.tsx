import { useState } from 'react';

import { AppText, Button, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme';

/** Shown when the person's household can't be loaded and nothing is saved on the device. */
export function LoadFailed({ onRetry }: { onRetry(): Promise<unknown> }) {
  const theme = useTheme();
  const { signOut } = useAuth();
  const [retrying, setRetrying] = useState(false);
  return (
    <Screen title="Can’t load your household" subtitle="Your information is safe. Kinroot just can’t reach it right now.">
      <AppText style={{ marginBottom: theme.spacing.sm }}>Check your connection and try again.</AppText>
      <Button
        label="Try again"
        loading={retrying}
        onPress={() => {
          setRetrying(true);
          onRetry().finally(() => setRetrying(false));
        }}
      />
      <Button label="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}
