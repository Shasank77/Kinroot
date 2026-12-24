import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

/** The tick box drawn on checklist rows; the row itself handles the press. */
export function CheckBox({ on }: { on: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: on ? theme.colours.primaryFill : theme.colours.outline,
        backgroundColor: on ? theme.colours.primaryFill : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {on ? <AppText colour={theme.colours.primaryText} style={{ lineHeight: 18 }}>✓</AppText> : null}
    </View>
  );
}
