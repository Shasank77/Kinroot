import { Benefits } from '@/components/help/Benefits';
import { SampleDayCard } from '@/components/help/SampleDayCard';
import { PublicPageLinks } from '@/components/help/PublicPageLinks';
import { FreeOfferCard } from '@/components/plans/FreeOfferCard';
import { router } from 'expo-router';
import { Image, View } from 'react-native';

import { AppText, Button, Card, CardTitle, Picture, Screen } from '@/components/ui';
import { FREE_ACCESS_UNTIL, freeAccessActive } from '@/domain/plans';
import { useAuth } from '@/lib/auth';
import { useInIphoneBrowser } from '@/lib/homeScreen';
import { useSentCode } from '@/lib/sentCode';
import { useTheme } from '@/theme';
import { useWide } from '@/theme/useWide';

/** The first page anyone sees until they sign in. */
export default function WelcomeScreen() {
  const theme = useTheme();
  const { sampleMode, explore } = useAuth();
  const inIphoneBrowser = useInIphoneBrowser();
  const sent = useSentCode();
  const wide = useWide();
  return (
    <Screen
      title="Kinroot"
      sampleNote={false}
      maxWidth={480}
      columns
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
      <View style={wide ? { flexDirection: 'row', alignItems: 'center', gap: 64, paddingVertical: 48 } : { gap: theme.spacing.lg }}>
        <View style={{ gap: wide ? theme.spacing.xxl : theme.spacing.lg, ...(wide ? { flex: 6 } : null) }}>
          <AppText
            variant="display"
            accessibilityRole="header"
            aria-level={2}
            style={wide ? { fontSize: 56, lineHeight: 60, letterSpacing: -1 } : { fontSize: 32, lineHeight: 38 }}>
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
          {wide ? null : <SampleDayCard />}
          <View style={{ gap: theme.spacing.md, ...(wide ? { maxWidth: 400 } : null) }}>
            <Button label="Create an account" onPress={() => router.push('/sign-up')} />
            <Button label="Sign in" variant="secondary" onPress={() => router.push('/sign-in')} />
            <Button label="I have an invitation code" variant="secondary" onPress={() => router.push('/join')} />
          </View>
        </View>
        {wide ? (
          <View style={{ flex: 5, padding: 40, borderRadius: 28, backgroundColor: theme.colours.tiles.mint.fill }}>
            <SampleDayCard />
          </View>
        ) : null}
      </View>
      <Benefits />
      <View style={wide ? { flexDirection: 'row', alignItems: 'center', gap: 64, paddingVertical: 48 } : { gap: theme.spacing.lg }}>
        <View style={wide ? { flex: 5 } : null}>
          <Picture name="home" width={wide ? 400 : 260} />
        </View>
        <View style={{ gap: theme.spacing.lg, ...(wide ? { flex: 6 } : null) }}>
          {freeAccessActive() ? <FreeOfferCard until={FREE_ACCESS_UNTIL} /> : null}
          <Button label="Help" variant="secondary" onPress={() => router.push('/help')} />
          <PublicPageLinks />
        </View>
      </View>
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
