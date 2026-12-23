import { View } from 'react-native';

import { AppText, Card, Screen } from '@/components/ui';
import { formatPrice, PLANS, TRIAL_DAYS, type PlanId } from '@/domain/plans';
import { useTheme } from '@/theme';

const planOrder: PlanId[] = ['free', 'plus', 'pro', 'family'];

export default function MeScreen() {
  const theme = useTheme();
  return (
    <Screen title="Me" subtitle="Your profile, brief time, calendars and plan">
      <Card>
        <AppText variant="subtitle">Morning brief</AppText>
        <AppText muted>Every day at 6:00 am. You can change the time or turn it off.</AppText>
      </Card>
      <Card>
        <AppText variant="subtitle">Plans</AppText>
        <AppText variant="caption" muted>
          {TRIAL_DAYS}-day free trial on Plus, Pro and Family
        </AppText>
        {planOrder.map((id) => (
          <View
            key={id}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              paddingVertical: theme.spacing.xs,
            }}>
            <AppText>{PLANS[id].name}</AppText>
            <AppText muted>{formatPrice(id, 'AUD')}</AppText>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
