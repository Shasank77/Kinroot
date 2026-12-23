import { View } from 'react-native';

import { BriefSettings } from '@/components/brief/BriefSettings';
import { PhoneCalendarSettings } from '@/components/calendar/PhoneCalendarSettings';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';
import { formatPrice, PLANS, TRIAL_DAYS, type PlanId } from '@/domain/plans';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme';

const planOrder: PlanId[] = ['free', 'plus', 'pro', 'family'];

export default function MeScreen() {
  const theme = useTheme();
  const { session, sampleMode, signOut } = useAuth();
  const me = useMyHousehold().data?.me;
  return (
    <Screen title="Me" subtitle="Your profile, brief time, calendars and plan">
      <Card>
        <AppText variant="subtitle">{me?.name ?? 'You'}</AppText>
        <AppText muted>{sampleMode ? 'Sample mode: nothing is saved.' : session?.user.email}</AppText>
        {!sampleMode ? <Button label="Sign out" variant="secondary" onPress={signOut} /> : null}
      </Card>
      {me ? <BriefSettings key={me.id} me={me} /> : null}
      <PhoneCalendarSettings />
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

