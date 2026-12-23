import { router } from 'expo-router';
import { Image, View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme';

/** The first page anyone sees until they sign in. */
export default function WelcomeScreen() {
  const theme = useTheme();
  const { sampleMode, explore } = useAuth();
  return (
    <Screen
      title="Kinroot"
      subtitle="Your household's day in one place"
      sampleNote={false}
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
        <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        <Button label="Create an account" variant="secondary" onPress={() => router.push('/sign-up')} />
        <View style={{ height: 1, backgroundColor: theme.colours.border }} />
        <AppText muted>Has someone invited you to their household?</AppText>
        <Button label="I have an invitation code" variant="secondary" onPress={() => router.push('/join')} />
      </Card>
      {sampleMode ? (
        <Card style={{ gap: theme.spacing.md }}>
          <AppText variant="subtitle">Accounts aren’t connected yet</AppText>
          <AppText muted>
            This copy of Kinroot was built without its account settings, so signing in won’t work. You can still look
            around with sample data.
          </AppText>
          <Button label="Look around with sample data" variant="secondary" onPress={explore} />
        </Card>
      ) : null}
    </Screen>
  );
}
