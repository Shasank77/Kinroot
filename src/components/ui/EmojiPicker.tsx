import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Disclosure } from './Disclosure';
import { Pressable } from './Press';

const EMOJI: [string, string][] = [
  ['👩', 'Woman'],
  ['👨', 'Man'],
  ['🧑', 'Person'],
  ['👧', 'Girl'],
  ['👦', 'Boy'],
  ['👶', 'Baby'],
  ['👵', 'Older woman'],
  ['👴', 'Older man'],
  ['🐶', 'Dog'],
  ['🐱', 'Cat'],
  ['🐰', 'Rabbit'],
  ['🐟', 'Fish'],
  ['🦄', 'Unicorn'],
  ['🦖', 'Dinosaur'],
  ['🦋', 'Butterfly'],
  ['🌻', 'Sunflower'],
  ['⭐', 'Star'],
  ['🌈', 'Rainbow'],
  ['🚀', 'Rocket'],
  ['⚽', 'Football'],
  ['🎨', 'Paint'],
  ['🎸', 'Guitar'],
  ['🍕', 'Pizza'],
  ['☕', 'Coffee'],
];

interface EmojiPickerProps {
  /** Whose circle it is, to show their initial as the other choice. */
  name: string;
  colour: string;
  value: string | null;
  onChange(emoji: string | null): void;
}

/** An emoji for someone's circle, or their initial. Folded away, because most people keep the initial. */
export function EmojiPicker({ name, colour, value, onChange }: EmojiPickerProps) {
  const theme = useTheme();
  const initial = name.trim().slice(0, 1).toUpperCase() || '?';
  const choices: [string | null, string][] = [[null, 'Initial'], ...EMOJI];
  // One from a later version that isn't offered here still shows, so saving doesn't change it.
  if (value && !EMOJI.some(([emoji]) => emoji === value)) choices.push([value, 'The emoji from before']);
  return (
    <Disclosure label="Emoji in the circle" summary={value ? `${value} in place of the initial` : `None, so it shows ${initial}`}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Emoji" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {choices.map(([emoji, label]) => {
          const selected = emoji === value;
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityLabel={label}
              aria-checked={selected}
              onPress={() => onChange(emoji)}
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: selected ? 3 : 1,
                borderColor: selected ? theme.colours.primary : theme.colours.border,
              }}>
              <Avatar name={initial} colour={colour} emoji={emoji} size={selected ? 40 : 42} />
            </Pressable>
          );
        })}
      </View>
      <AppText variant="caption" muted>
        Everyone in the household sees it.
      </AppText>
    </Disclosure>
  );
}
