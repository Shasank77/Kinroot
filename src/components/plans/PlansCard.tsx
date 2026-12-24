import { router } from 'expo-router';

import { CardTitle, AppText, Button, Card } from '@/components/ui';
import { errorText } from '@/data/hooks';
import { PLANS } from '@/domain/plans';
import { useTheme } from '@/theme';

import { longDate, usePlanStatus } from './usePlanStatus';

/** Me tab: the plan you're on, and the way to the plans page. */
export function PlansCard() {
  const theme = useTheme();
  const status = usePlanStatus();
  return (
    <Card>
      <CardTitle>Your plan</CardTitle>
      {status.ready ? (
        <AppText>
          {PLANS[status.plan].name}
          {status.note ? ` (${status.note})` : ''}
        </AppText>
      ) : (
        <AppText muted colour={status.error ? theme.colours.danger : undefined}>
          {status.error ? errorText(status.error) : 'Loading…'}
        </AppText>
      )}
      {status.ready && status.offerUntil ? (
        <AppText variant="caption" muted>
          {`Everything is free until ${longDate(status.offerUntil)}.`}
        </AppText>
      ) : null}
      <Button label="Compare plans" variant="secondary" onPress={() => router.push('/plans')} />
    </Card>
  );
}
