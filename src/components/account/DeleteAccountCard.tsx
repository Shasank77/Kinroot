import { AppText, Button, Card, CardTitle, ErrorText } from '@/components/ui';
import { errorText, useAccountDeletionPreview, useDeleteMyAccount, useMyHousehold } from '@/data/hooks';
import { deletionMessage } from '@/domain/account';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { DELETE_ACCOUNT_URL, openPage } from '@/lib/links';
import { useIsOnline } from '@/lib/online';

/**
 * Settings: delete your account and data for good (needed for the app stores too).
 * On the set-up page, for someone in no household, it's only the button, so it doesn't draw a new person's eye.
 */
export function DeleteAccountCard() {
  const { signOut } = useAuth();
  const inHousehold = !!useMyHousehold().data;
  const online = useIsOnline();
  // Loaded when asked for, so the message is about the households they are in then.
  const preview = useAccountDeletionPreview(false);
  const remove = useDeleteMyAccount();

  const start = async () => {
    // After a failed load, `data` can still hold an older answer.
    const { data: previews, isError } = await preview.refetch();
    if (!previews || isError) return;
    const ok = await confirm('Delete your Kinroot account?', deletionMessage(previews), 'Delete account');
    if (!ok) return;
    const deleted = await remove.mutateAsync().then(
      () => true,
      () => false,
    );
    // Clears this phone's saved settings and offline copy as well.
    if (deleted) await signOut().catch(() => undefined);
  };

  const errors = (
    <>
      {remove.error ? <ErrorText variant="body">{errorText(remove.error)}</ErrorText> : null}
      {preview.error ? <ErrorText variant="body">{errorText(preview.error)}</ErrorText> : null}
      {online ? null : (
        <AppText variant="caption" muted>
          You’re offline. Connect to the internet first.
        </AppText>
      )}
    </>
  );
  const button = { loading: remove.isPending || preview.isFetching, disabled: !online, onPress: start };

  if (!inHousehold) {
    return (
      <>
        {errors}
        <Button label="Delete my account" variant="secondary" {...button} />
      </>
    );
  }
  return (
    <Card>
      <CardTitle>Delete account</CardTitle>
      <AppText muted>
        Deletes your profile and your own data straight away. Shared plans stay for the other adults in your household.
        If you’re the primary account holder, another adult takes over; if no other adult is left, the whole household is
        deleted.
      </AppText>
      <Button
        label="More about deleting your account"
        variant="secondary"
        accessibilityRole="link"
        onPress={() => openPage(DELETE_ACCOUNT_URL)}
      />
      {errors}
      <Button label="Delete account" variant="danger" {...button} />
    </Card>
  );
}
