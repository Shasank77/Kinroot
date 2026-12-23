import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, ChoiceChips, TextField } from '@/components/ui';
import { errorText, useMyHousehold, usePlanDetails, useRedeemPromoCode } from '@/data/hooks';
import {
  formatPrice,
  freeAccessActive,
  isPromoCodeShape,
  PLANS,
  TRIAL_DAYS,
  yearlySaving,
  type BillingPeriod,
  type PlanId,
} from '@/domain/plans';
import { useTheme } from '@/theme';

const planOrder: PlanId[] = ['free', 'plus', 'pro', 'family'];

function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Me tab: your plan, the launch offer, prices and promo codes. */
export function PlansCard() {
  const theme = useTheme();
  const household = useMyHousehold().data?.household;
  const currency = household && household.country !== 'AU' ? 'USD' : 'AUD';
  const details = usePlanDetails().data;
  const redeem = useRedeemPromoCode();
  const [period, setPeriod] = useState<BillingPeriod>('month');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();

  const offerUntil = details?.freeAccessUntil ? new Date(details.freeAccessUntil) : null;
  const offerOn = offerUntil ? freeAccessActive(new Date(), offerUntil) : false;

  const submit = async () => {
    setCodeError(undefined);
    if (!isPromoCodeShape(code)) {
      setCodeError('Promo codes look like KIN-ABCD-2345.');
      return;
    }
    const grant = await redeem.mutateAsync(code).catch(() => undefined);
    if (grant === null) setCodeError('That code didn’t work. It may be mistyped, already used or expired.');
    if (grant) setCode('');
  };

  return (
    <Card>
      <AppText variant="subtitle">Your plan</AppText>
      <AppText>{details ? `${PLANS[details.plan].name}${offerOn ? ' (launch offer)' : ''}` : 'Loading…'}</AppText>

      {offerOn && offerUntil ? (
        <View style={{ backgroundColor: theme.colours.accentSoft, borderRadius: theme.radii.md, padding: theme.spacing.md }}>
          <AppText variant="caption">Everything is free until {longDate(offerUntil.toISOString())} while Kinroot launches.</AppText>
        </View>
      ) : null}

      {details?.promo ? (
        <AppText variant="caption" colour={theme.colours.primary}>
          Your promo code gives you {PLANS[details.promo.plan].name} from {longDate(details.promo.startsAt)} to{' '}
          {longDate(details.promo.endsAt)}.
        </AppText>
      ) : (
        <View style={{ gap: theme.spacing.sm }}>
          <TextField
            label="Promo code"
            value={code}
            onChangeText={setCode}
            placeholder="KIN-ABCD-2345"
            autoCapitalize="characters"
            autoCorrect={false}
            error={codeError ?? errorText(redeem.error)}
            hint="Early testers get 3 months of Pro after the launch offer ends."
          />
          <Button label="Use code" variant="secondary" onPress={submit} loading={redeem.isPending} />
        </View>
      )}

      <ChoiceChips<BillingPeriod>
        label="Prices"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'month', label: 'Monthly' },
          { value: 'year', label: 'Yearly' },
        ]}
      />
      <AppText variant="caption" muted>
        {TRIAL_DAYS}-day free trial on Plus, Pro and Family
      </AppText>
      {planOrder.map((id) => {
        const saving = period === 'year' ? yearlySaving(id, currency) : 0;
        return (
          <View key={id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: theme.spacing.xs }}>
            <AppText>{PLANS[id].name}</AppText>
            <AppText muted>
              {formatPrice(id, currency, period)}
              {saving > 0 ? ` · save ${saving}%` : ''}
            </AppText>
          </View>
        );
      })}
    </Card>
  );
}
