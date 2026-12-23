import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

interface MemberChipsProps {
  label?: string;
  members: { id: string; name: string; colour: string }[];
  selected: string[];
  /** Single: picking one replaces the choice, and picking it again clears it. */
  mode?: 'multiple' | 'single';
  onChange(ids: string[]): void;
}

export function MemberChips({ label, members, selected, mode = 'multiple', onChange }: MemberChipsProps) {
  const theme = useTheme();
  const toggle = (id: string) => {
    const on = selected.includes(id);
    if (mode === 'single') onChange(on ? [] : [id]);
    else onChange(on ? selected.filter((s) => s !== id) : [...selected, id]);
  };
  return (
    <View style={{ gap: theme.spacing.xs }}>
      {label ? <AppText variant="caption">{label}</AppText> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {members.map((member) => {
          const on = selected.includes(member.id);
          return (
            <Pressable
              key={member.id}
              accessibilityRole={mode === 'single' ? 'radio' : 'checkbox'}
              accessibilityState={mode === 'single' ? { selected: on } : { checked: on }}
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
                borderColor: on ? member.colour : theme.colours.border,
                backgroundColor: on ? theme.colours.primarySoft : theme.colours.surface,
              }}>
              <Avatar name={member.name} colour={member.colour} size={32} />
              <AppText>{member.name}</AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
