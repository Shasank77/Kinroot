import { Pressable, ScrollView, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

interface MemberChipsProps {
  label?: string;
  members: { id: string; name: string; colour: string; emoji?: string | null }[];
  selected: string[];
  /** Single: picking one replaces the choice, and picking it again clears it. */
  mode?: 'multiple' | 'single';
  /** For filters: starts with an "Everyone" chip, chosen while nobody is picked. Forms leave it out. */
  everyone?: boolean;
  /** Keeps everyone on one row that scrolls sideways, to save height. */
  oneRow?: boolean;
  onChange(ids: string[]): void;
}

export function MemberChips({ label, members, selected, mode = 'multiple', everyone, oneRow, onChange }: MemberChipsProps) {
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
  const nobody = selected.length === 0;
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
        style={[chip(on), { paddingLeft: 4 }, oneRow ? null : { maxWidth: '100%' }]}>
        <Avatar name={member.name} colour={member.colour} emoji={member.emoji} size={32} />
        <AppText style={{ flexShrink: 1 }}>{member.name}</AppText>
      </Pressable>
    );
  });
  if (everyone) {
    chips.unshift(
      <Pressable
        key="everyone"
        accessibilityRole={mode === 'single' ? 'radio' : 'checkbox'}
        aria-checked={nobody}
        onPress={() => onChange([])}
        style={chip(nobody)}>
        <AppText colour={nobody ? theme.colours.primary : theme.colours.text}>Everyone</AppText>
      </Pressable>,
    );
  }
  return (
    <View
      accessibilityRole={mode === 'single' ? 'radiogroup' : undefined}
      accessibilityLabel={mode === 'single' ? label : undefined}
      style={{ gap: theme.spacing.xs }}>
      {label ? <AppText variant="caption">{label}</AppText> : null}
      {oneRow ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.spacing.sm }}>
          {chips}
        </ScrollView>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>{chips}</View>
      )}
    </View>
  );
}
