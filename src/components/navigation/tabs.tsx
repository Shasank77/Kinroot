import { View, type ColorValue } from 'react-native';

import { AppText, SymbolView, type SymbolViewProps } from '@/components/ui';
import { useLateTasks } from '@/data/hooks';
import type { TabName } from '@/domain/access';
import { textOn, useTheme } from '@/theme';

type IconName = SymbolViewProps['name'];

export interface Tab {
  name: TabName;
  title: string;
  icon: IconName;
}

export const TABS: Tab[] = [
  { name: 'index', title: 'Today', icon: { ios: 'sun.max', android: 'wb_sunny', web: 'wb_sunny' } },
  { name: 'work', title: 'Work', icon: { ios: 'briefcase', android: 'work', web: 'work' } },
  { name: 'family', title: 'Family', icon: { ios: 'person.3', android: 'groups', web: 'groups' } },
  { name: 'health', title: 'Health', icon: { ios: 'heart', android: 'favorite', web: 'favorite' } },
  { name: 'me', title: 'Me', icon: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' } },
];

/** A tab's icon. */
export function TabIcon({ tab, color, speaks }: { tab: Tab; color: ColorValue; speaks: boolean }) {
  if (tab.name === 'family') return <FamilyIcon name={tab.icon} color={color} speaks={speaks} />;
  return <SymbolView name={tab.icon} tintColor={color} size={24} />;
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
