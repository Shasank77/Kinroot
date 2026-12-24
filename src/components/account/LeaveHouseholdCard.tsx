import { AppText, Button, Card, CardTitle, ErrorText } from '@/components/ui';
import { errorText, useAccountDeletionPreview, useLeaveHousehold, useMyHousehold } from '@/data/hooks';
import { isPrimaryHolder } from '@/domain/access';
import { leaveMessage } from '@/domain/account';
import { confirm } from '@/lib/confirm';

/** Me tab: leave this household, to join or start another. For adults; a teen is removed by an adult. */
export function LeaveHouseholdCard() {
  const mine = useMyHousehold().data;
  // Loaded when asked for, so the message is about the household as it is then.
  const preview = useAccountDeletionPreview(false);
  const leave = useLeaveHousehold();
  if (mine?.me.kind !== 'adult') return null;
  const { household, me } = mine;

  const start = async () => {
    const { data } = await preview.refetch();
    const place = data?.find((p) => p.householdId === household.id);
    if (!place) return;
    const ok = await confirm(`Leave ${household.name}?`, leaveMessage(place, isPrimaryHolder(household, me)), 'Leave');
    // The set-up page opens once it's done.
    if (ok) leave.mutate(household.id);
  };

  const error = leave.error ?? preview.error;
  return (
    <Card>
      <CardTitle>Leave household</CardTitle>
      <AppText muted>
        Started a household by mistake, or moving to another one? You can only be in one at a time. Your jobs and pay come
        with you.
      </AppText>
      {error ? <ErrorText variant="body">{errorText(error)}</ErrorText> : null}
      <Button label={`Leave ${household.name}`} variant="danger" loading={leave.isPending || preview.isFetching} onPress={start} />
    </Card>
  );
}
