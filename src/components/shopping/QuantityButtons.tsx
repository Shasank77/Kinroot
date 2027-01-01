import { View } from 'react-native';

import { AppText, ICONS, SymbolView } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { MAX_COUNT } from '@/domain/shopping';
import { useTheme } from '@/theme';

interface QuantityButtonsProps {
  name: string;
  count: number;
  onChange(count: number): void;
  onRemove(): void;
}

/** Minus and plus at the side of an item. At one, the minus becomes a cross that takes the item off. */
export function QuantityButtons({ name, count, onChange, onRemove }: QuantityButtonsProps) {
  const theme = useTheme();
  const last = count <= 1;
  const full = count >= MAX_COUNT;
  const button = { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    // The buttons have their own empty edges, so names get that room on narrow phones.
    <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -theme.spacing.md }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={last ? `Remove ${name}` : `One less ${name}`}
        onPress={() => (last ? onRemove() : onChange(count - 1))}
        style={button}>
        <SymbolView name={last ? ICONS.close : ICONS.less} tintColor={last ? theme.colours.textMuted : theme.colours.primary} size={20} />
      </Pressable>
      <AppText accessibilityLabel={`${count} ${name}`} style={[theme.figures, { minWidth: 22, textAlign: 'center' }]}>
        {count}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`One more ${name}`}
        disabled={full}
        onPress={() => onChange(count + 1)}
        style={[button, full ? { opacity: 0.4 } : undefined]}>
        <SymbolView name={ICONS.add} tintColor={theme.colours.primary} size={20} />
      </Pressable>
    </View>
  );
}
