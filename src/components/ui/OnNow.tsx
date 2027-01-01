import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Moving } from './Moving';

/** "On now" with a small light that glows, beside work that is under way. */
export function OnNow() {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
      <Moving motion="glow" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colours.softPrimary }} />
      <AppText variant="caption" colour={theme.colours.softPrimary}>
        On now
      </AppText>
    </View>
  );
}
