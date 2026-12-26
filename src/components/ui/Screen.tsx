import { useQueryClient } from '@tanstack/react-query';
import { useSegments } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, View, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorSpotsProvider, useErrorSpots } from '@/lib/revealError';
import { isBackendReady } from '@/lib/supabase';
import { usePullToRefresh } from '@/lib/pullToRefresh';
import { useTheme } from '@/theme';
import { useWide } from '@/theme/useWide';

import { AppText } from './AppText';
import { OfflineBanner } from './OfflineBanner';
import { FooterContext } from './StickyFooter';

interface ScreenProps {
  /** Leave out on stack screens, where the navigation header shows the title. */
  title?: string;
  subtitle?: string;
  /** Shown in place of the title text, such as the Kinroot wordmark. */
  header?: ReactNode;
  /** False on pages before sign-in, which show no household data. */
  sampleNote?: boolean;
  /** How wide the content may get. */
  maxWidth?: number;
  /** Uses the width of a computer, for a page with Columns. */
  columns?: boolean;
  /** Stays in the corner while the page scrolls, such as the plus button. */
  floating?: ReactNode;
  /** Beside the title, such as search. */
  action?: ReactNode;
  /** Pulling the page down loads everything again. The tabs always have it. */
  refreshes?: boolean;
  children: ReactNode;
}

/** How wide a page with columns gets on a computer. */
export const COLUMNS_WIDTH = 1120;

/** Room at the end of the page, so what floats never covers the last row. */
const FLOATING_SPACE = 72;

/** Moving through the page with the Tab key on the web, what is focused stops above what floats. */
const CLEAR_OF_FLOATING = Platform.OS === 'web' ? ({ scrollPaddingBottom: FLOATING_SPACE } as ViewStyle) : undefined;

/** A tab screen: title, optional subtitle and scrolling content, centred on wide web screens. */
export function Screen({ title, subtitle, header, sampleNote = true, maxWidth = 720, columns, floating, action, refreshes, children }: ScreenProps) {
  const theme = useTheme();
  const wide = useWide();
  const [footer, setFooter] = useState<ReactNode>(null);
  const insets = useSafeAreaInsets();
  // The tab bar already keeps the tabs clear of a phone's home bar.
  const inTabs = useSegments()[0] === '(tabs)';
  const { value, frame, scrollProps } = useErrorSpots();
  const client = useQueryClient();
  const pull = usePullToRefresh(scrollProps.ref, () => client.refetchQueries({ type: 'active' }), refreshes ?? inTabs);
  return (
    <SafeAreaView edges={title ? ['top'] : []} style={{ flex: 1, backgroundColor: theme.colours.background }}>
      <View ref={frame} role="main" style={{ flex: 1 }}>
        <ScrollView
          {...scrollProps}
          refreshControl={
            pull.native ? (
              <RefreshControl {...pull.native} tintColor={theme.colours.primary} colors={[theme.colours.primary]} progressBackgroundColor={theme.colours.surface} />
            ) : undefined
          }
          keyboardShouldPersistTaps="handled"
          style={floating ? CLEAR_OF_FLOATING : undefined}
          contentContainerStyle={{
            padding: theme.spacing.lg,
            paddingBottom: theme.spacing.lg + (inTabs || footer ? 0 : insets.bottom) + (floating ? FLOATING_SPACE : 0),
            gap: theme.spacing.lg,
            width: '100%',
            maxWidth: columns && wide ? COLUMNS_WIDTH : maxWidth,
            alignSelf: 'center',
          }}>
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.md }}>
              <View style={{ flex: 1, gap: theme.spacing.xs }}>
                {header ?? (
                  <AppText variant="display" accessibilityRole="header">
                    {title}
                  </AppText>
                )}
                {subtitle ? <AppText muted>{subtitle}</AppText> : null}
              </View>
              {action}
            </View>
          ) : null}
          {isBackendReady ? <OfflineBanner /> : sampleNote ? <SampleDataNote /> : null}
          <ErrorSpotsProvider value={value}>
            <FooterContext value={setFooter}>{children}</FooterContext>
          </ErrorSpotsProvider>
        </ScrollView>
        {pull.indicator}
        {floating}
      </View>
      {footer ? (
        <View style={{ backgroundColor: theme.colours.surface, borderTopWidth: 1, borderColor: theme.colours.border, paddingBottom: inTabs ? 0 : insets.bottom }}>
          <View style={{ width: '100%', maxWidth, alignSelf: 'center', paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md, gap: theme.spacing.sm }}>
            {footer}
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function SampleDataNote() {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colours.accentSoft,
        borderRadius: theme.radii.md,
        padding: theme.spacing.md,
      }}>
      <AppText variant="caption">
        Showing sample data. Add your Supabase settings to .env to use real data.
      </AppText>
    </View>
  );
}
