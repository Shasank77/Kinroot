import { AppText, Card, CardTitle, Disclosure } from '@/components/ui';
import { needsPlan, staysFree } from '@/domain/plans';

import { longDate } from './usePlanStatus';

/** When the launch offer ends, and exactly what is free after it. */
export function FreeOfferCard({ until }: { until: Date }) {
  const list = (items: string[]) => items.map((item) => `• ${item}`).join('\n');
  return (
    <Card>
      <CardTitle>{`Everything is free until ${longDate(until)}`}</CardTitle>
      <AppText muted>After that, the essentials stay free and what you’ve already added stays. You’re only charged if you subscribe.</AppText>
      <Disclosure label="See what stays free">
        <AppText variant="subtitle">Stays free</AppText>
        <AppText>{list(staysFree())}</AppText>
        <AppText variant="subtitle">Needs a plan after the offer</AppText>
        <AppText>{list(needsPlan())}</AppText>
      </Disclosure>
    </Card>
  );
}
