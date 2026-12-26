import { View } from 'react-native';

import { textOn } from '@/theme';

import { AppText } from './AppText';

/** The smallest an initial gets, however small its circle. */
const MIN_INITIAL = 12;

interface AvatarProps {
  name: string;
  colour: string;
  /** Shown in place of the initial. */
  emoji?: string | null;
  size?: number;
}

/** Someone's circle, in their colour. */
export function Avatar({ name, colour, emoji, size = 32 }: AvatarProps) {
  const text = emoji ? size * 0.55 : Math.max(MIN_INITIAL, size * 0.42);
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
      <AppText variant="caption" colour={textOn(colour)} allowFontScaling={false} style={{ fontSize: text, lineHeight: Math.min(size, Math.round(text * 1.3)) }}>
        {emoji || name.slice(0, 1).toUpperCase()}
      </AppText>
    </View>
  );
}
