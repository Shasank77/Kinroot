import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isBackendReady } from '@/lib/supabase';
import { useTheme } from '@/theme';

import { AppText } from './AppText';

interface ScreenProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** A tab screen: title, optional subtitle and scrolling content, centred on wide web screens. */
export function Screen({ title, subtitle, children }: ScreenProps) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.colours.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          gap: theme.spacing.lg,
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
        }}>
        <View style={{ gap: theme.spacing.xs }}>
          <AppText variant="display" accessibilityRole="header">
            {title}
          </AppText>
          {subtitle ? <AppText muted>{subtitle}</AppText> : null}
        </View>
        {isBackendReady ? null : <SampleDataNote />}
        {children}
      </ScrollView>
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
