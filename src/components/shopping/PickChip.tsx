import { AppText, ICONS, SymbolView } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useTheme } from '@/theme';

interface PickChipProps {
  label: string;
  icon: 'add' | 'check' | 'close';
  /** Filled in, because it's on the list. */
  on?: boolean;
  role: 'button' | 'checkbox';
  accessibilityLabel: string;
  disabled?: boolean;
  onPress(): void;
}

/** One item to tap under the shopping box. */
export function PickChip({ label, icon, on = false, role, accessibilityLabel, disabled, onPress }: PickChipProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      aria-checked={role === 'checkbox' ? on : undefined}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 44,
        maxWidth: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.xs,
        paddingLeft: theme.spacing.sm,
        paddingRight: theme.spacing.md,
        borderRadius: theme.radii.pill,
        borderWidth: 1,
        borderColor: on ? theme.colours.primary : theme.colours.outline,
        backgroundColor: on ? theme.colours.primarySoft : undefined,
      }}>
      <SymbolView name={ICONS[icon]} tintColor={theme.colours.primary} size={18} />
      <AppText colour={on ? theme.colours.primary : theme.colours.text} style={{ flexShrink: 1 }}>
        {label}
      </AppText>
    </Pressable>
  );
}
