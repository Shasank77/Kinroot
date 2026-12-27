import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BackArrow } from '@/components/BackArrow';
import { SideMenu } from '@/components/navigation/SideMenu';
import { PageTitle } from '@/components/PageTitle';
import { NoticeBar } from '@/components/ui';
import { RepoProvider } from '@/data/RepoProvider';
import { AuthProvider, useAuth } from '@/lib/auth';
import { FONTS } from '@/lib/fonts';
import { useSpaceKey } from '@/lib/spaceKey';
import { useLeaveWithoutHousehold } from '@/lib/useLeaveWithoutHousehold';
import { useWebApp } from '@/lib/webApp';
import { useTheme } from '@/theme';

import search from '../../landing/search.json';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts(FONTS);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;
  return (
    // Expo Router's own provider always answers zero on the web, which would put the tab bar's
    // labels under an iPhone's home bar when Kinroot is opened from the Home Screen.
    <SafeAreaProvider>
      <AuthProvider>
        <RepoProvider>
          <RootNavigation />
        </RepoProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootNavigation() {
  const theme = useTheme();
  useSpaceKey();
  useWebApp();
  useLeaveWithoutHousehold();
  const { session, exploring } = useAuth();
  const inside = !!session || exploring;
  const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: theme.colours.primary,
          background: theme.colours.background,
          card: theme.colours.surface,
          text: theme.colours.text,
          border: theme.colours.border,
        },
      }}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {/* Without a back title, the arrow is named after the page before it, which can be a code name like "(tabs)". */}
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: theme.colours.background }}>
      {inside ? <SideMenu /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
      <Stack
        screenOptions={({ navigation }) => ({
          headerBackTitle: 'Back',
          headerTitleStyle: { fontFamily: theme.type.title.fontFamily },
          // The web's own arrow is 30 by 30, too small for a thumb. Phones keep their system one.
          ...(Platform.OS === 'web'
            ? { headerLeft: ({ canGoBack }: { canGoBack?: boolean }) => (canGoBack ? <BackArrow onPress={navigation.goBack} /> : null) }
            : null),
        })}
        screenLayout={({ children, options }) => <PageTitle title={options.title}>{children}</PageTitle>}>
        {/* Signed out, only the login pages exist, so any link lands on the welcome page. */}
        <Stack.Protected guard={!inside} redirectTo={{ name: '(tabs)' }}>
          <Stack.Screen name="welcome" options={{ title: Platform.OS === 'web' ? search.home.title : 'Welcome', headerShown: false }} />
          <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
          <Stack.Screen name="sign-up" options={{ title: 'Create an account' }} />
          <Stack.Screen name="join" options={{ title: 'Join with an invitation code' }} />
        </Stack.Protected>
        {/* Open to everyone, because some questions are about signing in. */}
        <Stack.Screen name="help" options={{ title: 'Help' }} />
        <Stack.Protected guard={inside} redirectTo={{ name: 'welcome' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ title: 'Set up your household', headerShown: false }} />
          <Stack.Screen name="member/new" options={{ title: 'Add someone', presentation: 'modal' }} />
          <Stack.Screen name="member/[id]" options={{ title: 'Edit' }} />
          <Stack.Screen name="users/index" options={{ title: 'Manage users' }} />
          <Stack.Screen name="users/[id]" options={{ title: 'Permissions' }} />
          <Stack.Screen name="invite" options={{ title: 'Invite to the household', presentation: 'modal' }} />
          <Stack.Screen name="event/new" options={{ title: 'New event', presentation: 'modal' }} />
          <Stack.Screen name="event/[id]" options={{ title: 'Event' }} />
          <Stack.Screen name="job/new" options={{ title: 'New job or client', presentation: 'modal' }} />
          <Stack.Screen name="job/[id]" options={{ title: 'Job' }} />
          <Stack.Screen name="work/new" options={{ title: 'Add work', presentation: 'modal' }} />
          <Stack.Screen name="work/[id]" options={{ title: 'Work entry' }} />
          <Stack.Screen name="regular-shift/new" options={{ title: 'Regular shifts', presentation: 'modal' }} />
          <Stack.Screen name="regular-shift/[id]" options={{ title: 'Regular shifts' }} />
          <Stack.Screen name="regular-shift/index" options={{ title: 'Regular shifts' }} />
          <Stack.Screen name="time-off/index" options={{ title: 'Days off and holidays' }} />
          <Stack.Screen name="search" options={{ title: 'Search' }} />
          <Stack.Screen name="time-off/new" options={{ title: 'Plan time off', presentation: 'modal' }} />
          <Stack.Screen name="time-off/[id]" options={{ title: 'Time off' }} />
          <Stack.Screen name="activity/new" options={{ title: 'New activity', presentation: 'modal' }} />
          <Stack.Screen name="activity/[id]" options={{ title: 'Activity' }} />
          <Stack.Screen name="routine/new" options={{ title: 'New routine', presentation: 'modal' }} />
          <Stack.Screen name="routine/[id]" options={{ title: 'Routine' }} />
          <Stack.Screen name="task/new" options={{ title: 'New task', presentation: 'modal' }} />
          <Stack.Screen name="task/[id]" options={{ title: 'Task' }} />
          <Stack.Screen name="challenge/new" options={{ title: 'New challenge', presentation: 'modal' }} />
          <Stack.Screen name="challenge/[id]" options={{ title: 'Family challenge' }} />
          <Stack.Screen name="workout/new" options={{ title: 'New workout', presentation: 'modal' }} />
          <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="shopping" options={{ title: 'Shopping list' }} />
          <Stack.Screen name="plans" options={{ title: 'Plans' }} />
          <Stack.Screen name="settings/brief" options={{ title: 'Morning brief' }} />
          <Stack.Screen name="settings/reminders" options={{ title: 'Activity reminders' }} />
          <Stack.Screen name="settings/location" options={{ title: 'Location and currency' }} />
          <Stack.Screen name="settings/calendars" options={{ title: 'Phone calendars' }} />
          <Stack.Screen name="settings/appearance" options={{ title: 'Light or dark' }} />
          <Stack.Screen name="settings/about" options={{ title: 'Privacy and contact' }} />
          <Stack.Screen name="settings/account" options={{ title: 'Sign-in and account' }} />
        </Stack.Protected>
      </Stack>
      </View>
      </View>
      <NoticeBar />
    </ThemeProvider>
  );
}
