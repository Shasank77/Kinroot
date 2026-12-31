import { View } from 'react-native';

import { AppText, Button, Card, ICONS, SymbolView } from '@/components/ui';
import {
  PLAN_SUMMARIES,
  planAction,
  PLANS,
  TRIAL_DAYS,
  type BillingPeriod,
  type PlanId,
} from '@/domain/plans';
import { useTheme } from '@/theme';

import { PriceCards } from './PriceCards';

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
  onPeriod(period: BillingPeriod): void;
  onChoose(): void;
}

/** One plan: its price, who it suits, and the button to subscribe or change to it. */
export function PlanOption({ id, currency, period, subscribed, now, nowNote, message, onPeriod, onChoose }: PlanOptionProps) {
  const theme = useTheme();
  const action = planAction(id, subscribed);
  const current = id === now;
  // Free is what someone goes back to when an offer ends, so there is nothing to press.
  const later = !current && id === 'free' && !subscribed;
  return (
    <Card style={current ? { borderColor: theme.colours.primary, borderWidth: 2 } : undefined}>
      <AppText variant="title" accessibilityRole="header">
        {PLANS[id].name}
      </AppText>
      <AppText muted>{PLAN_SUMMARIES[id]}</AppText>
      {PLANS[id].monthlyPrice ? <PriceCards id={id} currency={currency} period={period} onChange={onPeriod} /> : null}
      {action.kind === 'subscribe' ? (
        <AppText variant="caption" colour={theme.colours.primary}>{`${TRIAL_DAYS}-day free trial`}</AppText>
      ) : null}
      {current ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
          <SymbolView name={ICONS.check} tintColor={theme.colours.primary} size={20} />
          <AppText variant="subtitle" colour={theme.colours.primary} style={{ flexShrink: 1 }}>
            Your plan now{nowNote ? ` (${nowNote})` : ''}
          </AppText>
        </View>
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
