import { View } from 'react-native';

import { AppText, CardTitle } from '@/components/ui';
import { SymbolView } from '@/components/ui/SymbolView';
import { useTheme } from '@/theme';

import { BENEFITS } from './benefitList';

/** What Kinroot does, in three lines. The web shows screens from the app with them. */
export function Benefits() {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.md }}>
      {BENEFITS.map((benefit) => (
        <View key={benefit.title} style={{ flexDirection: 'row', gap: theme.spacing.md }}>
          <SymbolView name={benefit.icon} tintColor={theme.colours.primary} size={24} />
          <View style={{ flex: 1 }}>
            <CardTitle>{benefit.title}</CardTitle>
            <AppText muted>{benefit.text}</AppText>
          </View>
        </View>
      ))}
    </View>
  );
}
