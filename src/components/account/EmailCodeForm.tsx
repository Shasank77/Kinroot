import { useState, type ReactNode } from 'react';

import { AppText, Button, Card, TextField } from '@/components/ui';
import { errorText } from '@/data/hooks';
import { isValidEmail, useAuth } from '@/lib/auth';
import { useTheme } from '@/theme';

interface EmailCodeFormProps {
  heading: string;
  /** True on the pages that make a new account when the email has none. */
  createAccount: boolean;
  /** The label on the button that finishes signing in. */
  finishLabel: string;
  /** Extra fields shown above the email. */
  children?: ReactNode;
  /** False while the extra fields still need something. */
  fieldsReady?: boolean;
  /** Runs before the code is sent, to keep what was typed. */
  beforeSend?: (email: string) => Promise<void>;
}

/** Asks for an email, sends a 6-digit code to it, then checks the code. The root layout moves on once signed in. */
export function EmailCodeForm({
  heading,
  createAccount,
  finishLabel,
  children,
  fieldsReady = true,
  beforeSend,
}: EmailCodeFormProps) {
  const theme = useTheme();
  const { sendCode, verifyCode } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState<'send' | 'verify' | null>(null);
  const [error, setError] = useState<string>();

  async function run(kind: 'send' | 'verify', action: () => Promise<void>) {
    setBusy(kind);
    setError(undefined);
    setResent(false);
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  if (sentTo) {
    return (
      <Card style={{ gap: theme.spacing.md }}>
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
          autoFocus
          error={error}
          hint={resent ? 'We sent a new code.' : undefined}
        />
        <Button
          label={finishLabel}
          loading={busy === 'verify'}
          disabled={code.length !== 6 || busy !== null}
          onPress={() => run('verify', () => verifyCode(sentTo, code))}
        />
        <Button
          label="Send a new code"
          variant="secondary"
          loading={busy === 'send'}
          disabled={busy !== null}
          onPress={() =>
            run('send', async () => {
              await sendCode(sentTo, { createAccount });
              setCode('');
              setResent(true);
            })
          }
        />
        <Button
          label="Go back and change my details"
          variant="secondary"
          disabled={busy !== null}
          onPress={() => {
            setSentTo(null);
            setCode('');
            setError(undefined);
            setResent(false);
          }}
        />
      </Card>
    );
  }

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <AppText variant="subtitle">{heading}</AppText>
      {children}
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
        loading={busy === 'send'}
        disabled={!fieldsReady || !isValidEmail(email)}
        onPress={() =>
          run('send', async () => {
            const address = email.trim();
            await beforeSend?.(address);
            await sendCode(address, { createAccount });
            setSentTo(address);
          })
        }
      />
      <AppText variant="caption" muted>
        No password needed. We email you a 6-digit code each time you sign in.
      </AppText>
    </Card>
  );
}
