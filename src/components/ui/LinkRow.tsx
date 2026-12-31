import { Pressable } from './Press';
import { SymbolView, type SymbolViewProps } from './SymbolView';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

interface LinkRowProps {
  icon: SymbolViewProps['name'];
  title: string;
  /** What is set now, such as "6:00 am". */
  detail?: string;
  onPress(): void;
}

/** A line that opens a page. */
export function LinkRow({ icon, title, detail, onPress }: LinkRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 56, paddingVertical: theme.spacing.xs }}>
      <SymbolView name={icon} tintColor={theme.colours.primary} size={24} />
      <View style={{ flex: 1 }}>
        <AppText>{title}</AppText>
        {detail ? (
          <AppText variant="caption" muted>
            {detail}
          </AppText>
        ) : null}
      </View>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={theme.colours.textMuted} size={20} />
    </Pressable>
  );
}
