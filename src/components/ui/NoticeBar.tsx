import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { announce } from '@/lib/announce';
import { useNotice } from '@/lib/notice';
import { useTheme } from '@/theme';

import { AppText } from './AppText';

/** The short message from showNotice(), above the tab bar. */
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
        left: theme.spacing.lg,
        right: theme.spacing.lg,
        bottom: insets.bottom + 74,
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
