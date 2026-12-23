import { View } from 'react-native';

import { textOn } from '@/theme';

import { AppText } from './AppText';

export function Avatar({ name, colour, size = 32 }: { name: string; colour: string; size?: number }) {
  return (
    <View
      accessibilityLabel={name}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colour,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <AppText variant="caption" colour={textOn(colour)} style={{ fontSize: size * 0.4 }}>
        {name.slice(0, 1).toUpperCase()}
      </AppText>
    </View>
  );
}
