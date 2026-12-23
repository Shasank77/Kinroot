import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Image } from 'react-native';

import { AppText, Button, Card, Screen, TextField } from '@/components/ui';
import { errorText } from '@/data/hooks';
import { isValidEmail, useAuth } from '@/lib/auth';
import { useTheme } from '@/theme';

export default function SignInScreen() {
  const theme = useTheme();
  const { session, sampleMode, sendCode, verifyCode } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (sampleMode || session) return <Redirect href="/" />;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title="Kinroot"
      subtitle="Your household's day in one place"
      header={
        <Image
          source={
            theme.scheme === 'dark'
              ? require('../../assets/images/wordmark-dark.png')
              : require('../../assets/images/wordmark.png')
          }
          accessibilityRole="header"
          accessibilityLabel="Kinroot"
          style={{ width: 202, height: 70 }}
          resizeMode="contain"
        />
      }>
      <Card style={{ gap: theme.spacing.md }}>
        {sentTo ? (
          <>
            <AppText variant="subtitle">Check your email</AppText>
            <AppText muted>We sent a 6-digit code to {sentTo}.</AppText>
            <TextField
              label="Code"
              value={code}
              onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              placeholder="123456"
              error={error}
            />
            <Button
              label="Sign in"
              loading={busy}
              disabled={code.length !== 6}
              onPress={() => run(() => verifyCode(sentTo, code))}
            />
            <Button
              label="Use a different email"
              variant="secondary"
              onPress={() => {
                setSentTo(null);
                setCode('');
                setError(undefined);
              }}
            />
          </>
        ) : (
          <>
            <AppText variant="subtitle">Sign in or create an account</AppText>
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              placeholder="you@example.com"
              error={error}
            />
            <Button
              label="Email me a code"
              loading={busy}
              disabled={!isValidEmail(email)}
              onPress={() =>
                run(async () => {
                  await sendCode(email);
                  setSentTo(email.trim());
                })
              }
            />
            <AppText variant="caption" muted>
              No password needed. Google and Apple sign-in are coming.
            </AppText>
          </>
        )}
      </Card>
    </Screen>
  );
}
