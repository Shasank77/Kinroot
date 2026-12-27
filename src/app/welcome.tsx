import { SampleDayCard } from '@/components/help/SampleDayCard';
import { PublicPageLinks } from '@/components/help/PublicPageLinks';
import { FreeOfferCard } from '@/components/plans/FreeOfferCard';
import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from '@/components/ui/SymbolView';
import { Image, View } from 'react-native';

import { AppText, Button, Card, CardTitle, Picture, Screen } from '@/components/ui';
import { FREE_ACCESS_UNTIL, freeAccessActive } from '@/domain/plans';
import { useAuth } from '@/lib/auth';
import { useInIphoneBrowser } from '@/lib/homeScreen';
import { useSentCode } from '@/lib/sentCode';
import { useTheme } from '@/theme';

const BENEFITS: { icon: SymbolViewProps['name']; title: string; text: string }[] = [
  {
    icon: { ios: 'sun.max', android: 'wb_sunny', web: 'wb_sunny' },
    title: 'Start the day knowing what’s on',
    text: 'One short brief with your work, tasks and family plans.',
  },
  {
    icon: { ios: 'person.3', android: 'groups', web: 'groups' },
    title: 'Share the load at home',
    text: 'Routines, activities, tasks and shopping, and who does what.',
  },
  {
    icon: { ios: 'briefcase', android: 'work', web: 'work' },
    title: 'Keep track of work',
    text: 'Log hours for every job and see what you can expect to earn.',
  },
];

/** The first page anyone sees until they sign in. */
export default function WelcomeScreen() {
  const theme = useTheme();
  const { sampleMode, explore } = useAuth();
  const inIphoneBrowser = useInIphoneBrowser();
  const sent = useSentCode();
  return (
    <Screen
      title="Kinroot"
      sampleNote={false}
      maxWidth={480}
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
      <Picture name="home" width={260} />
      <AppText variant="display" accessibilityRole="header" aria-level={2}>
        Your shifts, your pay and the kids’ day, in one plan.
      </AppText>
      {sent ? (
        <Card style={{ gap: theme.spacing.md }}>
          <CardTitle>Got your code?</CardTitle>
          <AppText muted>We emailed a code to {sent.email}.</AppText>
          <Button label="Enter the code" onPress={() => router.push(`/${sent.page}`)} />
        </Card>
      ) : null}
      {inIphoneBrowser ? (
        <Card>
          <CardTitle>Add Kinroot to your Home Screen first</CardTitle>
          <AppText>
            Tap Share, then Add to Home Screen. If you can’t see Share, tap the three dots first.
          </AppText>
          <AppText muted>Then open Kinroot from its icon and sign in there. The icon keeps its own sign-in.</AppText>
        </Card>
      ) : null}
      <SampleDayCard />
      <View style={{ gap: theme.spacing.md }}>
        <Button label="Create an account" onPress={() => router.push('/sign-up')} />
        <Button label="Sign in" variant="secondary" onPress={() => router.push('/sign-in')} />
        <Button label="I have an invitation code" variant="secondary" onPress={() => router.push('/join')} />
      </View>
      <View style={{ gap: theme.spacing.md }}>
        {BENEFITS.map((benefit) => (
          <View key={benefit.title} style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <SymbolView name={benefit.icon} tintColor={theme.colours.primary} size={24} />
            <View style={{ flex: 1 }}>
              <CardTitle>{benefit.title}</CardTitle>
              <AppText muted>{benefit.text}</AppText>
            </View>
          </View>
        ))}
      </View>
      {freeAccessActive() ? <FreeOfferCard until={FREE_ACCESS_UNTIL} /> : null}
      <Button label="Help" variant="secondary" onPress={() => router.push('/help')} />
      <PublicPageLinks />
      {sampleMode ? (
        <Card style={{ gap: theme.spacing.md }}>
          <CardTitle>Accounts aren’t connected yet</CardTitle>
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
