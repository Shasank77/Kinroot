import { useEffect, useState, type ReactNode } from 'react';

import { AppText, Button, Card, CardTitle, TextField } from '@/components/ui';
import { errorText } from '@/data/hooks';
import type { CodePage } from '@/domain/signIn';
import { isValidEmail, useAuth } from '@/lib/auth';
import { clearSentCode, readSentCode, saveSentCode } from '@/lib/sentCode';
import { useTheme } from '@/theme';

interface EmailCodeFormProps {
  heading: string;
  /** The page this form is on, to come back to if the app restarts before the code is typed. */
  page: CodePage;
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
  page,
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

  useEffect(() => {
    let active = true;
    readSentCode().then((sent) => {
      if (active && sent?.page === page) setSentTo((current) => current ?? sent.email);
    });
    return () => {
      active = false;
    };
  }, [page]);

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
        <CardTitle>Check your email</CardTitle>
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
          onPress={() => 
            run('verify', async () => {
              await verifyCode(sentTo, code);
              await clearSentCode();
            })
          }
        />
        <Button
          label="Send a new code"
          variant="secondary"
          loading={busy === 'send'}
          disabled={busy !== null}
          onPress={() =>
            run('send', async () => {
              await sendCode(sentTo, { createAccount });
              await saveSentCode({ page, email: sentTo });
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
            clearSentCode();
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
      <CardTitle>{heading}</CardTitle>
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
            await saveSentCode({ page, email: address });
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
