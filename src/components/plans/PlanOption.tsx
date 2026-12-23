import { View } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import {
  formatPrice,
  perPersonPrice,
  PLAN_SUMMARIES,
  planAction,
  PLANS,
  TRIAL_DAYS,
  yearlySaving,
  type BillingPeriod,
  type PlanId,
} from '@/domain/plans';
import { useTheme } from '@/theme';

interface PlanOptionProps {
  id: PlanId;
  currency: 'USD' | 'AUD';
  period: BillingPeriod;
  subscribed: PlanId | null;
  /** Shown under the button after it's pressed. */
  message: string | null;
  onChoose(): void;
}

/** One plan: its price, who it suits, and the button to subscribe or change to it. */
export function PlanOption({ id, currency, period, subscribed, message, onChoose }: PlanOptionProps) {
  const theme = useTheme();
  const action = planAction(id, subscribed);
  const current = action.kind === 'current';
  const saving = period === 'year' ? yearlySaving(id, currency) : 0;
  const perPerson = perPersonPrice(id, currency, period);
  return (
    <Card style={current ? { borderColor: theme.colours.primary, borderWidth: 2 } : undefined}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: theme.spacing.md }}>
        <AppText variant="title" accessibilityRole="header">
          {PLANS[id].name}
        </AppText>
        <AppText variant="subtitle">{formatPrice(id, currency, period)}</AppText>
      </View>
      {perPerson ? <AppText variant="caption">{`Shared by up to ${PLANS[id].seats} people: ${perPerson}`}</AppText> : null}
      <AppText muted>{PLAN_SUMMARIES[id]}</AppText>
      {saving > 0 || action.kind === 'subscribe' ? (
        <AppText variant="caption" colour={theme.colours.primary}>
          {[saving > 0 ? `Save ${saving}% on 12 monthly payments` : null, action.kind === 'subscribe' ? `${TRIAL_DAYS}-day free trial` : null]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      ) : null}
      <Button label={action.label} variant={id === 'free' || current ? 'secondary' : 'primary'} disabled={current} onPress={onChoose} />
      {message ? (
        <AppText variant="caption" accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}
    </Card>
  );
}
