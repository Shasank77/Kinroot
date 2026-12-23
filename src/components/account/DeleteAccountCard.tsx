import { useState } from 'react';

import { AppText, Button, Card } from '@/components/ui';
import { errorText, useAccountDeletionPreview, useDeleteMyAccount } from '@/data/hooks';
import { deletionMessage } from '@/domain/account';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { DELETE_ACCOUNT_URL, openPage } from '@/lib/links';
import { useTheme } from '@/theme';

/** Me tab: delete your account and data for good (needed for the app stores too). */
export function DeleteAccountCard() {
  const theme = useTheme();
  const { session, signOut } = useAuth();
  const [asked, setAsked] = useState(false);
  const preview = useAccountDeletionPreview(asked && !!session);
  const remove = useDeleteMyAccount();

  const start = async () => {
    setAsked(true);
    const previews = preview.data ?? (await preview.refetch()).data;
    if (!previews) return;
    const ok = await confirm('Delete your Kinroot account?', deletionMessage(previews), 'Delete account');
    if (!ok) return;
    const deleted = await remove.mutateAsync().then(
      () => true,
      () => false,
    );
    // Clears this phone's saved settings and offline copy as well.
    if (deleted) await signOut().catch(() => undefined);
  };

  return (
    <Card>
      <AppText variant="subtitle">Delete account</AppText>
      <AppText muted>
        Deletes your profile and your own data straight away. Shared plans stay for the other adults in your household.
        If you’re the primary account holder, another adult takes over; if no other adult is left, the whole household is
        deleted.
      </AppText>
      {remove.error ? <AppText colour={theme.colours.danger}>{errorText(remove.error)}</AppText> : null}
      {preview.error ? <AppText colour={theme.colours.danger}>{errorText(preview.error)}</AppText> : null}
      <Button
        label="More about deleting your account"
        variant="secondary"
        accessibilityRole="link"
        onPress={() => openPage(DELETE_ACCOUNT_URL)}
      />
      <Button label="Delete account" variant="danger" loading={remove.isPending || preview.isFetching} onPress={start} />
    </Card>
  );
}
