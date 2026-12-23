import { useMySubscription, usePlanDetails } from '@/data/hooks';
import { freeAccessActive, planStatus, type PlanId } from '@/domain/plans';

/** Everything the Me tab and the plans page say about the person's own plan. */
export function usePlanStatus() {
  const details = usePlanDetails();
  const subscription = useMySubscription();
  const ready = details.data !== undefined && subscription.data !== undefined;
  const error = details.error ?? subscription.error;
  if (!ready) return { ready: false as const, error };

  const { plan: effective, freeAccessUntil, promo } = details.data!;
  const now = new Date();
  const offerUntil = freeAccessUntil ? new Date(freeAccessUntil) : null;
  const offerOn = offerUntil ? freeAccessActive(now, offerUntil) : false;
  const promoOn = !!promo && now >= new Date(promo.startsAt) && now < new Date(promo.endsAt);
  const subscribed: PlanId | null = subscription.data?.plan ?? null;
  return {
    ready: true as const,
    ...planStatus({ effective, subscribed, offerOn, promoOn }),
    subscription: subscription.data ?? null,
    subscribed,
    offerUntil: offerOn ? offerUntil : null,
    promo,
  };
}

export function longDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
}
