import { router } from 'expo-router';
import { useState } from 'react';

import { EmailCodeForm } from '@/components/account/EmailCodeForm';
import { Button, Screen, TextField } from '@/components/ui';
import { validateName } from '@/domain/memberInput';
import { savePendingSetup } from '@/lib/pendingSetup';

export default function SignUpScreen() {
  const [displayName, setDisplayName] = useState('');
  return (
    <Screen sampleNote={false}>
      <EmailCodeForm
        page="sign-up"
        heading="Create your account"
        createAccount
        finishLabel="Create account"
        fieldsReady={!validateName(displayName)}
        beforeSend={(email) => savePendingSetup({ email, displayName: displayName.trim(), inviteCode: null })}>
        <TextField
          label="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          autoComplete="name"
          placeholder="Sam"
          error={displayName ? validateName(displayName) : undefined}
        />
      </EmailCodeForm>
      <Button label="Already have an account? Sign in" variant="secondary" onPress={() => router.replace('/sign-in')} />
      <Button label="I have an invitation code" variant="secondary" onPress={() => router.replace('/join')} />
    </Screen>
  );
}
