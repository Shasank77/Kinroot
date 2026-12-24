import { router } from 'expo-router';

import { AppText, Button, Card } from '@/components/ui';

/** Me tab: opens the Help page. */
export function HelpCard() {
  return (
    <Card>
      <AppText variant="subtitle">Help</AppText>
      <AppText muted>Answers to common questions, and a quick tour of the app.</AppText>
      <Button label="Open Help" variant="secondary" onPress={() => router.push('/help')} />
    </Card>
  );
}
