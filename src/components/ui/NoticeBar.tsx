import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { announce } from '@/lib/announce';
import { useNotice } from '@/lib/notice';
import { useTheme } from '@/theme';

import { AppText } from './AppText';

const SIDE_GAP = 56;

/** The short message from showNotice(), over the page title, where it covers no buttons. */
export function NoticeBar() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const message = useNotice();
  useEffect(() => {
    if (message) announce(message);
  }, [message]);
  return (
    // Always there, because screen readers only follow a live area that existed before its text changed.
    <View
      aria-live="polite"
      style={{
        pointerEvents: 'none',
        position: 'absolute',
        // Leaves the back arrow in the corner clear.
        left: SIDE_GAP,
        right: SIDE_GAP,
        top: insets.top + theme.spacing.sm,
        alignItems: 'center',
      }}>
      {message ? (
        <View
          style={{
            maxWidth: 480,
            borderRadius: theme.radii.md,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.md,
            backgroundColor: theme.colours.text,
          }}>
          <AppText colour={theme.colours.background}>{message}</AppText>
        </View>
      ) : null}
    </View>
  );
}
