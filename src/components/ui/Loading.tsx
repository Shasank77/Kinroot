import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Card } from './Card';
import { Screen } from './Screen';

/** Grey shapes where rows are about to be, so the page keeps its shape while it loads. */
export function LoadingRows({ rows = 3 }: { rows?: number }) {
  const theme = useTheme();
  const bar = { height: 12, borderRadius: 6, backgroundColor: theme.colours.border } as const;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" style={{ gap: theme.spacing.sm }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ minHeight: 44, justifyContent: 'center', gap: theme.spacing.sm }}>
          <View style={[bar, { width: i % 2 ? '55%' : '70%' }]} />
          <View style={[bar, { width: i % 2 ? '40%' : '30%', opacity: 0.6 }]} />
        </View>
      ))}
    </View>
  );
}

/** A whole page that is still loading. */
export function LoadingScreen({ title, subtitle, rows = 5 }: { title?: string; subtitle?: string; rows?: number }) {
  return (
    <Screen title={title} subtitle={subtitle}>
      <Card>
        <LoadingRows rows={rows} />
      </Card>
    </Screen>
  );
}
