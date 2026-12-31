import { Pressable } from '@/components/ui/Press';
import { SymbolView } from '@/components/ui/SymbolView';

import { useTheme } from '@/theme';

/** The web's back arrow, large enough to tap. */
export function BackArrow({ onPress }: { onPress(): void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={onPress}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={theme.colours.text} size={24} />
    </Pressable>
  );
}
