import { useState } from 'react';

import { AppText, Button, Card, CardTitle, TextField } from '@/components/ui';
import { errorText, useRedeemPromoCode } from '@/data/hooks';
import type { PromoGrant } from '@/data/types';
import { isPromoCodeShape, PLANS } from '@/domain/plans';
import { useTheme } from '@/theme';

import { longDate } from './usePlanStatus';

/** Plans page: use a promo code, or see what the one you used gives you. */
export function PromoCodeCard({ promo }: { promo: PromoGrant | null }) {
  const theme = useTheme();
  const redeem = useRedeemPromoCode();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();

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
      <CardTitle>Promo code</CardTitle>
      {promo ? (
        <AppText variant="caption" colour={theme.colours.primary}>
          {`Your promo code gives you ${PLANS[promo.plan].name} from ${longDate(promo.startsAt)} to ${longDate(promo.endsAt)}.`}
        </AppText>
      ) : (
        <>
          <TextField
            label="Code"
            value={code}
            onChangeText={setCode}
            placeholder="KIN-ABCD-2345"
            autoCapitalize="characters"
            autoCorrect={false}
            error={codeError ?? errorText(redeem.error)}
            hint="Early testers get Pro until 30 April 2027, after the launch offer ends."
          />
          <Button label="Use code" variant="secondary" onPress={submit} loading={redeem.isPending} />
        </>
      )}
    </Card>
  );
}
