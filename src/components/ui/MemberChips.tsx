import { Pressable, ScrollView, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

interface MemberChipsProps {
  label?: string;
  members: { id: string; name: string; colour: string }[];
  selected: string[];
  /** Single: picking one replaces the choice, and picking it again clears it. */
  mode?: 'multiple' | 'single';
  /** Keeps everyone on one row that scrolls sideways, to save height. */
  oneRow?: boolean;
  onChange(ids: string[]): void;
}

export function MemberChips({ label, members, selected, mode = 'multiple', oneRow, onChange }: MemberChipsProps) {
  const theme = useTheme();
  const toggle = (id: string) => {
    const on = selected.includes(id);
    if (mode === 'single') onChange(on ? [] : [id]);
    else onChange(on ? selected.filter((s) => s !== id) : [...selected, id]);
  };
  const chips = members.map((member) => {
    const on = selected.includes(member.id);
    return (
      <Pressable
        key={member.id}
        accessibilityRole={mode === 'single' ? 'radio' : 'checkbox'}
        aria-checked={on}
        accessibilityLabel={member.name}
        onPress={() => toggle(member.id)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.xs,
          minHeight: 44,
          paddingLeft: 4,
          paddingRight: theme.spacing.md,
          borderRadius: theme.radii.pill,
          borderWidth: 1,
          borderColor: on ? theme.colours.primary : theme.colours.outline,
          backgroundColor: on ? theme.colours.primarySoft : theme.colours.surface,
        }}>
        <Avatar name={member.name} colour={member.colour} size={32} />
        <AppText>{member.name}</AppText>
      </Pressable>
    );
  });
  return (
    <View style={{ gap: theme.spacing.xs }}>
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
