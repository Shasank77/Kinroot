import { View } from 'react-native';

import type { FeatureTier } from '@/domain/plans';
import { useTheme } from '@/theme';

import { AppText } from './AppText';

/** The small Plus or Pro badge shown on a locked feature. */
export function TierBadge({ tier }: { tier: Exclude<FeatureTier, 'free'> }) {
  const theme = useTheme();
  const isPro = tier === 'pro';
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: 2,
        borderRadius: theme.radii.pill,
        backgroundColor: isPro ? theme.colours.primaryFill : theme.colours.accentSoft,
      }}>
      <AppText variant="caption" colour={isPro ? theme.colours.primaryText : theme.colours.text}>
        {isPro ? 'Pro' : 'Plus'}
      </AppText>
    </View>
  );
}
