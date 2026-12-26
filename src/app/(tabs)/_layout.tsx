import { Redirect, Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from '@/components/ui/SymbolView';
import { ActivityIndicator, useWindowDimensions, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TourCard } from '@/components/help/TourCard';
import { LoadFailed } from '@/components/LoadFailed';
import { PageTitle } from '@/components/PageTitle';
import { AppText } from '@/components/ui';
import { useBriefNotifications } from '@/data/brief';
import { useSyncChallengeMinutes } from '@/data/challenges';
import { useSyncQuietWindows } from '@/data/health';
import { useReminderNotifications } from '@/data/reminders';
import { useLateTasks, useMyHousehold, useTopUpShifts } from '@/data/hooks';
import { useLiveHousehold } from '@/data/live';
import { isPrimaryHolder, visibleTabs, type TabName } from '@/domain/access';
import { useAuth } from '@/lib/auth';
import { usePush } from '@/lib/push';

import { textOn, useTheme } from '@/theme';

type IconName = SymbolViewProps['name'];

const TABS: { name: TabName; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Today', icon: { ios: 'sun.max', android: 'wb_sunny', web: 'wb_sunny' } },
  { name: 'work', title: 'Work', icon: { ios: 'briefcase', android: 'work', web: 'work' } },
  { name: 'family', title: 'Family', icon: { ios: 'person.3', android: 'groups', web: 'groups' } },
  { name: 'health', title: 'Health', icon: { ios: 'heart', android: 'favorite', web: 'favorite' } },
  { name: 'me', title: 'Me', icon: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' } },
];

/** Height of the bottom tab bar, above any home bar area. */
const TAB_BAR_HEIGHT = 58;

export default function TabLayout() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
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

  // On wide web screens the tabs sit down the left side, as in the system design.
  const wide = width >= 1024;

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
          tabBarPosition: wide ? 'left' : 'bottom',
          tabBarVariant: wide ? 'material' : 'uikit',
          tabBarActiveTintColor: theme.colours.primary,
          tabBarInactiveTintColor: theme.colours.tabInactive,
          tabBarStyle: {
            backgroundColor: theme.colours.surface,
            borderColor: theme.colours.border,
            // The default bar is too short for the label's font, and cuts the bottom off letters like y.
            ...(wide ? null : { height: TAB_BAR_HEIGHT + insets.bottom }),
          },
          tabBarLabelStyle: { fontFamily: theme.type.caption.fontFamily, ...(wide ? null : { fontSize: 11, lineHeight: 16 }) },
        }}>
        {TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              href: shown.has(tab.name) ? undefined : null,
              tabBarIcon: ({ color, focused }) => (tab.name === 'family' ? <FamilyIcon name={tab.icon} color={color} speaks={focused} /> : <SymbolView name={tab.icon} tintColor={color} size={24} />),
            }}
          />
        ))}
      </Tabs>
    </View>
  );
}

/** The Family icon with a small number on it when tasks are late. The tab bar draws it twice, to fade between its colours, so only one says the number. */
function FamilyIcon({ name, color, speaks }: { name: IconName; color: ColorValue; speaks: boolean }) {
  const theme = useTheme();
  const late = useLateTasks();
  return (
    <View>
      <SymbolView name={name} tintColor={color} size={24} />
      {late > 0 ? (
        <View
          accessible={speaks}
          aria-hidden={!speaks}
          accessibilityLabel={speaks ? (late === 1 ? '1 late task' : `${late} late tasks`) : undefined}
          style={{
            position: 'absolute',
            top: -5,
            left: 14,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            paddingHorizontal: 4,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colours.danger,
          }}>
          <AppText aria-hidden allowFontScaling={false} colour={textOn(theme.colours.danger)} style={{ fontSize: 11, lineHeight: 14, fontFamily: theme.type.subtitle.fontFamily }}>
            {late > 9 ? '9+' : late}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
