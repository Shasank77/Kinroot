import { View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Pressable } from './Press';

interface MemberChipsProps {
  label?: string;
  members: { id: string; name: string; colour: string; emoji?: string | null }[];
  selected: string[];
  /** Single: picking one replaces the choice, and picking it again clears it. */
  mode?: 'multiple' | 'single';
  onChange(ids: string[]): void;
}

/** People to pick in a form. FaceSwitcher switches whose plans show. */
export function MemberChips({ label, members, selected, mode = 'multiple', onChange }: MemberChipsProps) {
  const theme = useTheme();
  const toggle = (id: string) => {
    const on = selected.includes(id);
    if (mode === 'single') onChange(on ? [] : [id]);
    else onChange(on ? selected.filter((s) => s !== id) : [...selected, id]);
  };
  const chip = (on: boolean): ViewStyle => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    minHeight: 44,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: on ? theme.colours.primary : theme.colours.outline,
    backgroundColor: on ? theme.colours.primarySoft : theme.colours.surface,
  });
  const chips = members.map((member) => {
    const on = selected.includes(member.id);
    return (
      <Pressable
        key={member.id}
        accessibilityRole={mode === 'single' ? 'radio' : 'checkbox'}
        aria-checked={on}
        accessibilityLabel={member.name}
        onPress={() => toggle(member.id)}
        // A long name wraps inside its chip instead of running off the page.
        style={[chip(on), { paddingLeft: 4, maxWidth: '100%' }]}>
        <Avatar name={member.name} colour={member.colour} emoji={member.emoji} size={32} />
        <AppText style={{ flexShrink: 1 }}>{member.name}</AppText>
      </Pressable>
    );
  });
  return (
    <View
      accessibilityRole={mode === 'single' ? 'radiogroup' : undefined}
      accessibilityLabel={mode === 'single' ? label : undefined}
      style={{ gap: theme.spacing.xs }}>
      {label ? <AppText variant="caption">{label}</AppText> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>{chips}</View>
    </View>
  );
}
