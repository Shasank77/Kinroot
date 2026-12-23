import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useWindowDimensions } from 'react-native';

import { useTheme } from '@/theme';

type IconName = SymbolViewProps['name'];

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Today', icon: { ios: 'sun.max', android: 'wb_sunny', web: 'wb_sunny' } },
  { name: 'work', title: 'Work', icon: { ios: 'briefcase', android: 'work', web: 'work' } },
  { name: 'family', title: 'Family', icon: { ios: 'person.3', android: 'groups', web: 'groups' } },
  { name: 'health', title: 'Health', icon: { ios: 'heart', android: 'favorite', web: 'favorite' } },
  { name: 'me', title: 'Me', icon: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' } },
];

export default function TabLayout() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  // On wide web screens the tabs sit down the left side, as in the system design.
  const wide = width >= 1024;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarVariant: wide ? 'material' : 'uikit',
        tabBarActiveTintColor: theme.colours.primary,
        tabBarInactiveTintColor: theme.colours.tabInactive,
        tabBarStyle: { backgroundColor: theme.colours.surface, borderColor: theme.colours.border },
        tabBarLabelStyle: { fontFamily: theme.type.caption.fontFamily },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color }) => <SymbolView name={tab.icon} tintColor={color} size={24} />,
          }}
        />
      ))}
    </Tabs>
  );
}
