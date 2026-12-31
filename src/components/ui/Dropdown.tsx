import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { ICONS } from './icons';
import { SymbolView } from './SymbolView';
import { Chevron } from './Disclosure';
import { Pressable } from './Press';

interface DropdownProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange(value: T): void;
}

/** One choice from a long list. Shows only the choice until it's opened. */
export function Dropdown<T extends string>({ label, options, value, onChange }: DropdownProps<T>) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const field = useRef<ComponentRef<typeof Pressable>>(null);
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      field.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const chosen = options.find((o) => o.value === value)?.label ?? value;
  const box = { borderWidth: 1, borderColor: theme.colours.outline, borderRadius: theme.radii.md, backgroundColor: theme.colours.surface };
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="caption">{label}</AppText>
      <Pressable
        ref={field}
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`${label} ${chosen}`}
        onPress={() => setOpen(!open)}
        style={[box, { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: theme.spacing.md, gap: theme.spacing.sm }]}>
        <AppText style={{ flex: 1 }}>{chosen}</AppText>
        <Chevron open={open} />
      </Pressable>
      {open ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[box, { overflow: 'hidden' }]}>
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                aria-checked={selected}
                onPress={() => {
                  setOpen(false);
                  field.current?.focus();
                  if (!selected) onChange(option.value);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: 44,
                  paddingHorizontal: theme.spacing.md,
                  borderTopWidth: index ? 1 : 0,
                  borderTopColor: theme.colours.border,
                  backgroundColor: selected ? theme.colours.primarySoft : undefined,
                }}>
                <AppText colour={selected ? theme.colours.primary : undefined} style={{ flex: 1 }}>
                  {option.label}
                </AppText>
                {selected ? <SymbolView name={ICONS.check} tintColor={theme.colours.primary} size={20} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
