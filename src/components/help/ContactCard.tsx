import Constants from 'expo-constants';
import { useState } from 'react';
import { Platform } from 'react-native';

import { AppText, Button, Card, ChoiceChips, ErrorText, TextField } from '@/components/ui';
import { CONTACT_MAX_LENGTH, CONTACT_TOPICS, contactEmailUrl, type ContactTopic } from '@/domain/contact';
import { openEmail, SUPPORT_EMAIL } from '@/lib/links';
import { useTheme } from '@/theme';

const SYSTEM: Partial<Record<typeof Platform.OS, string>> = { ios: 'iPhone or iPad', android: 'Android', web: 'the web' };

/** Help page: pick a topic and write a message, which opens in the person's own email app to send. */
export function ContactCard() {
  const theme = useTheme();
  const [topic, setTopic] = useState<ContactTopic>('question');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<'opened' | 'failed' | null>(null);

  const write = async () => {
    const about = `Sent from Kinroot ${Constants.expoConfig?.version ?? ''} on ${SYSTEM[Platform.OS] ?? Platform.OS}`;
    const opened = await openEmail(contactEmailUrl(SUPPORT_EMAIL, topic, message, about));
    setResult(opened ? 'opened' : 'failed');
  };

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <AppText variant="subtitle" accessibilityRole="header">
        Contact us
      </AppText>
      <ChoiceChips<ContactTopic> label="What is it about?" value={topic} onChange={setTopic} options={CONTACT_TOPICS} />
      <TextField
        label="Your message"
        value={message}
        onChangeText={(text) => {
          setMessage(text);
          setResult(null);
        }}
        multiline
        maxLength={CONTACT_MAX_LENGTH}
        style={{ minHeight: 120, paddingVertical: theme.spacing.md, textAlignVertical: 'top' }}
      />
      <Button label="Open in my email app" disabled={!message.trim()} onPress={write} />
      {result === 'opened' ? (
        <AppText role="status">Press send in your email app to finish.</AppText>
      ) : null}
      {result === 'failed' ? <ErrorText variant="body">Your email app didn’t open.</ErrorText> : null}
      <AppText variant="caption" muted selectable>
        No email app? Write to {SUPPORT_EMAIL} from any email account.
      </AppText>
    </Card>
  );
}
