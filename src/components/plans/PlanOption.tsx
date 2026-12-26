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
  /** The plan whose features the person has now, which an offer can raise above what they pay for. */
  now: PlanId;
  /** Why they have it, such as "free launch offer". */
  nowNote: string | null;
  /** Shown under the button after it's pressed. */
  message: string | null;
  onChoose(): void;
}

/** One plan: its price, who it suits, and the button to subscribe or change to it. */
export function PlanOption({ id, currency, period, subscribed, now, nowNote, message, onChoose }: PlanOptionProps) {
  const theme = useTheme();
  const action = planAction(id, subscribed);
  const current = id === now;
  // Free is what someone goes back to when an offer ends, so there is nothing to press.
  const later = !current && id === 'free' && !subscribed;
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
      {current ? (
        <AppText variant="subtitle" colour={theme.colours.primary}>
          ✓ Your plan now{nowNote ? ` (${nowNote})` : ''}
        </AppText>
      ) : null}
      {later ? (
        <AppText variant="caption" muted>
          What you go back to when {PLANS[now].name} ends for you, unless you subscribe.
        </AppText>
      ) : null}
      {later || action.kind === 'current' ? null : (
        <Button label={action.label} variant={id === 'free' ? 'secondary' : 'primary'} onPress={onChoose} />
      )}
      {message ? (
        <AppText variant="caption" accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}
    </Card>
  );
}
