import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TourCard } from '@/components/help/TourCard';
import { LoadFailed } from '@/components/LoadFailed';
import { PageTitle } from '@/components/PageTitle';
import { TabIcon, TABS } from '@/components/navigation/tabs';
import { useBriefNotifications } from '@/data/brief';
import { useSyncChallengeMinutes } from '@/data/challenges';
import { useSyncQuietWindows } from '@/data/health';
import { useReminderNotifications } from '@/data/reminders';
import { useMyHousehold, useTopUpShifts } from '@/data/hooks';
import { useLiveHousehold } from '@/data/live';
import { isPrimaryHolder, visibleTabs } from '@/domain/access';
import { useAuth } from '@/lib/auth';
import { usePush } from '@/lib/push';

import { useTheme } from '@/theme';
import { useWide } from '@/theme/useWide';

/** Height of the bottom tab bar, above any home bar area. */
const TAB_BAR_HEIGHT = 58;

export default function TabLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // On a computer the menu down the side has the tabs, on every page.
  const wide = useWide();
  const { ready, session, sampleMode } = useAuth();
  const myHousehold = useMyHousehold();
  useLiveHousehold(myHousehold.data?.household.id);
  useTopUpShifts();
  useBriefNotifications();
  useSyncQuietWindows();
  useSyncChallengeMinutes();
  useReminderNotifications();
  usePush(myHousehold.data?.me.id);

  // With a backend: sign in first, then create or join a household.
  if (!sampleMode) {
    if (ready && !session) return <Redirect href="/welcome" />;
    if (!ready || myHousehold.isLoading) {
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colours.background }}>
          <ActivityIndicator color={theme.colours.primary} />
        </View>
      );
    }
    if (!myHousehold.data) {
      return myHousehold.isSuccess ? <Redirect href="/onboarding" /> : <LoadFailed onRetry={() => myHousehold.refetch()} />;
    }
  }

  // Work and Family hide for someone given no access to them.
  const shown = visibleTabs(myHousehold.data?.me, isPrimaryHolder(myHousehold.data?.household, myHousehold.data?.me));

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenLayout={({ children, options }) => (
          <View style={{ flex: 1 }}>
            <TourCard />
            <PageTitle title={options.title}>{children}</PageTitle>
          </View>
        )}
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: theme.colours.primary,
          tabBarInactiveTintColor: theme.colours.tabInactive,
          tabBarStyle: {
            backgroundColor: theme.colours.surface,
            borderColor: theme.colours.border,
            // The default bar is too short for the label's font, and cuts the bottom off letters like y.
            height: TAB_BAR_HEIGHT + insets.bottom,
            ...(wide ? { display: 'none' } : null),
          },
          tabBarLabelStyle: { fontFamily: theme.type.caption.fontFamily, fontSize: 11, lineHeight: 16 },
        }}>
        {TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              href: shown.has(tab.name) ? undefined : null,
              tabBarIcon: ({ color, focused }) => <TabIcon tab={tab} color={color} speaks={focused} />,
            }}
          />
        ))}
      </Tabs>
    </View>
  );
}
