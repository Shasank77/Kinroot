import { router, useSegments } from 'expo-router';
import { Image, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useMyHousehold } from '@/data/hooks';
import { isPrimaryHolder, visibleTabs, type TabName } from '@/domain/access';
import { useTheme } from '@/theme';
import { useWide } from '@/theme/useWide';

import { TabIcon, TABS } from './tabs';

const PATHS: Record<TabName, '/' | '/work' | '/family' | '/health' | '/me'> = { index: '/', work: '/work', family: '/family', health: '/health', me: '/me' };

/** The part of the app each page outside the tabs belongs to. */
const HOME_OF: Record<string, TabName> = {
  event: 'index',
  search: 'index',
  job: 'work',
  work: 'work',
  'regular-shift': 'work',
  'time-off': 'work',
  activity: 'family',
  routine: 'family',
  task: 'family',
  shopping: 'family',
  workout: 'health',
  challenge: 'health',
};

/** On a computer, the tabs down the left side of every page. */
export function SideMenu() {
  const theme = useTheme();
  const wide = useWide();
  const [first, second] = useSegments() as string[];
  const mine = useMyHousehold().data;
  if (!wide || !mine || first === 'onboarding') return null;
  const inTabs = first === '(tabs)';
  const current = inTabs ? ((second as TabName | undefined) ?? 'index') : (HOME_OF[first] ?? 'me');
  const shown = visibleTabs(mine.me, isPrimaryHolder(mine.household, mine.me));
  return (
    <View
      role="navigation"
      accessibilityLabel="Main menu"
      style={{
        width: 208,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.lg,
        gap: theme.spacing.xs,
        backgroundColor: theme.colours.surface,
        borderRightWidth: 1,
        borderColor: theme.colours.border,
      }}>
      <Image
        source={theme.scheme === 'dark' ? require('../../../assets/images/wordmark-dark.png') : require('../../../assets/images/wordmark.png')}
        accessible={false}
        aria-hidden
        style={{ width: 127, height: 44, marginLeft: theme.spacing.sm, marginBottom: theme.spacing.md }}
        resizeMode="contain"
      />
      {TABS.filter((tab) => shown.has(tab.name)).map((tab) => {
        const on = tab.name === current;
        const colour = on ? theme.colours.primary : theme.colours.tabInactive;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="link"
            aria-current={inTabs && on ? 'page' : undefined}
            // Goes back to the tabs, so a form with changes asks first and pages don't pile up.
            onPress={() => (inTabs ? router.navigate(PATHS[tab.name]) : router.dismissTo(PATHS[tab.name]))}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.md,
              minHeight: 48,
              paddingHorizontal: theme.spacing.md,
              borderRadius: theme.radii.md,
              backgroundColor: on ? theme.colours.primarySoft : 'transparent',
            }}>
            <TabIcon tab={tab} color={colour} speaks />
            <AppText variant={on ? 'subtitle' : 'body'} colour={on ? colour : theme.colours.text}>
              {tab.title}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
