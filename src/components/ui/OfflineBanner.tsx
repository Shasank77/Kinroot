import { useMutationState } from '@tanstack/react-query';
import { View } from 'react-native';

import { offlineMessage } from '@/data/offline';
import { useIsOnline } from '@/lib/online';
import { useTheme } from '@/theme';

import { AppText } from './AppText';

/** Says when the phone is offline and how many changes are waiting to send. */
export function OfflineBanner() {
  const theme = useTheme();
  const online = useIsOnline();
  // Changes made offline wait as paused saves until the connection is back.
  const waiting = useMutationState({ filters: { predicate: (m) => m.state.isPaused } }).length;
  const message = offlineMessage(online, waiting);
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: theme.colours.accentSoft, borderRadius: theme.radii.md, padding: theme.spacing.md }}>
      <AppText variant="caption">{message}</AppText>
    </View>
  );
}
