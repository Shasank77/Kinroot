import { router } from 'expo-router';
import { useState } from 'react';

import { EmailCodeForm } from '@/components/account/EmailCodeForm';
import { Button, Screen, TextField } from '@/components/ui';
import { isValidInviteCode, normaliseInviteCode, validateName } from '@/domain/memberInput';
import { savePendingSetup } from '@/lib/pendingSetup';

/** Sign in, or create an account, with an invitation code from someone's household. */
export default function JoinScreen() {
  const [inviteCode, setInviteCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  return (
    <Screen sampleNote={false}>
      <EmailCodeForm
        page="join"
        heading="Join your household"
        createAccount
        finishLabel="Continue"
        fieldsReady={isValidInviteCode(inviteCode) && !validateName(displayName)}
        beforeSend={(email) =>
          savePendingSetup({ email, displayName: displayName.trim(), inviteCode: normaliseInviteCode(inviteCode) })
        }>
        <TextField
          label="Invitation code"
          value={inviteCode}
          onChangeText={setInviteCode}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="8 letters or numbers"
          hint="It came from the person who invited you. If you're already in a household, signing in here won't move you to another one."
        />
        <TextField
          label="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          autoComplete="name"
          placeholder="Sam"
          error={displayName ? validateName(displayName) : undefined}
        />
      </EmailCodeForm>
      <Button label="No code? Create an account" variant="secondary" onPress={() => router.replace('/sign-up')} />
    </Screen>
  );
}
