import { router } from 'expo-router';

import { EmailCodeForm } from '@/components/account/EmailCodeForm';
import { Button, Screen } from '@/components/ui';

export default function SignInScreen() {
  return (
    <Screen sampleNote={false}>
      <EmailCodeForm page="sign-in" heading="Welcome back" createAccount={false} finishLabel="Sign in" />
      <Button label="New here? Create an account" variant="secondary" onPress={() => router.replace('/sign-up')} />
      <Button label="I have an invitation code" variant="secondary" onPress={() => router.replace('/join')} />
    </Screen>
  );
}
