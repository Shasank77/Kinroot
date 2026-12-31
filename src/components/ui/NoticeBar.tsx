import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { announce } from '@/lib/announce';
import { hideNotice, useNotice } from '@/lib/notice';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Press';

const SIDE_GAP = 56;

/** The short message from showNotice(), over the page title, where it covers no buttons. */
export function NoticeBar() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const notice = useNotice();
  const message = notice?.message;
  const action = notice?.action;
  useEffect(() => {
    if (notice) announce(notice.action ? `${notice.message} ${notice.action.label} is at the top of the page.` : notice.message);
  }, [notice]);
  return (
    // Always there, because screen readers only follow a live area that existed before its text changed.
    <View
      aria-live="polite"
      style={[
        action ? styles.letThrough : styles.untouchable,
        {
          position: 'absolute',
          // Leaves the back arrow in the corner clear.
          left: SIDE_GAP,
          right: SIDE_GAP,
          top: insets.top + theme.spacing.sm,
          alignItems: 'center',
        },
      ]}>
      {message ? (
        <View
          style={{
            maxWidth: 480,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.md,
            borderRadius: theme.radii.md,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.md,
            backgroundColor: theme.colours.text,
          }}>
          <AppText colour={theme.colours.background} style={{ flexShrink: 1 }}>
            {message}
          </AppText>
          {action ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                hideNotice();
                action.onPress();
              }}
              // 44 high to tap, without making the message taller.
              style={{ minHeight: 44, minWidth: 44, marginVertical: -theme.spacing.md, justifyContent: 'center', alignItems: 'center' }}>
              <AppText variant="subtitle" colour={theme.colours.background} style={{ textDecorationLine: 'underline' }}>
                {action.label}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// The web only understands box-none in a style sheet.
const styles = StyleSheet.create({ letThrough: { pointerEvents: 'box-none' }, untouchable: { pointerEvents: 'none' } });
