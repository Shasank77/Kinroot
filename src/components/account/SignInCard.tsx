import { useState } from 'react';

import { AppText, Button, Card, CardTitle, ErrorText } from '@/components/ui';
import { errorText, useMyHousehold } from '@/data/hooks';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';

/** Settings: who is signed in, and signing out of this device or all of them. */
export function SignInCard() {
  const { session, sampleMode, signOut, signOutEverywhere, stopExploring } = useAuth();
  const me = useMyHousehold().data?.me;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();

  const everywhere = async () => {
    const ok = await confirm(
      'Sign out on every device?',
      'You’ll need a new code to sign in on each one. Others can take up to an hour to notice.',
      'Sign out everywhere',
    );
    if (!ok) return;
    setBusy(true);
    setError(undefined);
    await signOutEverywhere().catch(setError);
    setBusy(false);
  };

  return (
    <Card>
      <CardTitle>{me?.name ?? 'You'}</CardTitle>
      <AppText muted>{sampleMode ? 'Sample mode: nothing is saved.' : session?.user.email}</AppText>
      {sampleMode ? (
        <Button label="Back to sign in" variant="secondary" onPress={stopExploring} />
      ) : (
        <>
          <Button label="Sign out" variant="secondary" onPress={signOut} />
          <Button label="Sign out on every device" variant="secondary" loading={busy} onPress={everywhere} />
          <AppText variant="caption" muted>
            Sign out covers only this device. Use every device if you lost a phone.
          </AppText>
          {error ? <ErrorText variant="body">{errorText(error)}</ErrorText> : null}
        </>
      )}
    </Card>
  );
}
