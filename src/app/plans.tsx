import { useState } from 'react';
import { View } from 'react-native';

import { FreeOfferCard } from '@/components/plans/FreeOfferCard';
import { PlanComparison } from '@/components/plans/PlanComparison';
import { PlanOption } from '@/components/plans/PlanOption';
import { PromoCodeCard } from '@/components/plans/PromoCodeCard';
import { longDate, usePlanStatus } from '@/components/plans/usePlanStatus';
import { AppText, Card, ChoiceChips, Disclosure, LoadingRows, Screen } from '@/components/ui';
import { errorText, useMyHousehold } from '@/data/hooks';
import { PLAN_ORDER, PLANS, type BillingPeriod, type PlanId } from '@/domain/plans';
import { useTheme } from '@/theme';

/** Compare every plan, and subscribe or change plan. Opened from Your plan on the Me tab. */
export default function PlansScreen() {
  const theme = useTheme();
  const household = useMyHousehold().data?.household;
  const currency = household && household.country !== 'AU' ? 'USD' : 'AUD';
  const status = usePlanStatus();
  const [period, setPeriod] = useState<BillingPeriod>('month');
  const [chosen, setChosen] = useState<PlanId | null>(null);

  if (!status.ready) {
    return (
      <Screen>
        <Card>{status.error ? <AppText colour={theme.colours.danger}>{errorText(status.error)}</AppText> : <LoadingRows rows={5} />}</Card>
      </Screen>
    );
  }

  const { subscription, subscribed, offerUntil } = status;
  // Paying isn't connected yet. When it is (RevenueCat, see docs/setup.md), start the purchase here instead.
  const notOpenYet = `Subscriptions aren’t open yet, so your plan hasn’t changed and nothing was charged.${
    offerUntil ? ` You have every feature free until ${longDate(offerUntil)}.` : ''
  }`;

  const choices = (
    <>
      <ChoiceChips<BillingPeriod>
        label="Pay"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'month', label: 'Monthly' },
          { value: 'year', label: 'Yearly' },
        ]}
      />

      {PLAN_ORDER.map((id) => (
        <PlanOption
          key={id}
          id={id}
          currency={currency}
          period={period}
          subscribed={subscribed}
          now={status.plan}
          nowNote={status.note}
          message={chosen === id ? notOpenYet : null}
          onChoose={() => setChosen(id)}
        />
      ))}

      <PlanComparison current={status.plan} />
    </>
  );

  return (
    <Screen>
      <Card>
        <AppText variant="caption" muted>
          Your plan
        </AppText>
        <AppText variant="title">
          {PLANS[status.plan].name}
          {status.note ? ` (${status.note})` : ''}
        </AppText>
        {subscription?.endsAt ? (
          <AppText muted>
            {subscription.status === 'trialing' ? 'Free trial until' : 'Current period ends'} {longDate(subscription.endsAt)}
          </AppText>
        ) : null}
      </Card>

      {offerUntil ? <FreeOfferCard until={offerUntil} /> : null}

      {offerUntil ? (
        // Nobody needs to choose yet, so the prices wait behind one tap.
        <Disclosure label="Compare the plans and prices" summary="You don’t need to choose anything until the offer ends.">
          <View style={{ gap: theme.spacing.lg }}>{choices}</View>
        </Disclosure>
      ) : (
        choices
      )}
      <PromoCodeCard promo={status.promo} />
    </Screen>
  );
}
