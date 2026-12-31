import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Pressable } from './Press';
import { SymbolView } from './SymbolView';

const FACE = 40;

interface FaceSwitcherProps {
  label: string;
  members: { id: string; name: string; colour: string; emoji?: string | null }[];
  /** Null shows everyone. */
  selected: string | null;
  onChange(id: string | null): void;
}

/** Everyone's faces in a row, to switch person in one tap. The chosen one opens up to show the name. */
export function FaceSwitcher({ label, members, selected, onChange }: FaceSwitcherProps) {
  const theme = useTheme();
  const face = (id: string | null, name: string, picture: ReactNode) => {
    const on = id === selected;
    return (
      <Pressable
        key={id ?? 'everyone'}
        accessibilityRole="radio"
        aria-checked={on}
        accessibilityLabel={name}
        // A second tap on someone goes back to everyone.
        onPress={() => onChange(on ? null : id)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: theme.spacing.sm,
          minWidth: FACE + 8,
          minHeight: FACE + 8,
          paddingLeft: on ? 3 : 0,
          paddingRight: on ? theme.spacing.md : 0,
          borderRadius: theme.radii.pill,
          borderWidth: 1,
          borderColor: on ? theme.colours.primary : 'transparent',
          backgroundColor: on ? theme.colours.primarySoft : 'transparent',
        }}>
        {picture}
        {on ? <AppText>{name}</AppText> : null}
      </Pressable>
    );
  };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText variant="caption">{label}</AppText>
      {/* The room around the faces is for the ring the keyboard draws, which the scrolling would cut off. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ margin: -theme.spacing.xs }}
        contentContainerStyle={{ gap: theme.spacing.xs, padding: theme.spacing.xs }}>
        {face(
          null,
          'Everyone',
          <View
            style={{
              width: FACE,
              height: FACE,
              borderRadius: FACE / 2,
              borderWidth: 1,
              borderColor: theme.colours.outline,
              backgroundColor: theme.colours.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <SymbolView name={{ ios: 'person.2', android: 'group', web: 'group' }} tintColor={theme.colours.primary} size={22} />
          </View>,
        )}
        {members.map((m) => face(m.id, m.name, <Avatar name={m.name} colour={m.colour} emoji={m.emoji} size={FACE} />))}
      </ScrollView>
    </View>
  );
}
