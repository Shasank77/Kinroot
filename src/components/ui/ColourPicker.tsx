import { useState } from 'react';
import { View } from 'react-native';

import { memberColours, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Press';

/** Read out by screen readers, in the order of memberColours. */
const COLOUR_NAMES = ['Violet', 'Amber', 'Coral', 'Sky blue', 'Green', 'Pink', 'Blue', 'Brown', 'Lime', 'Magenta'];

export function ColourPicker({ value, onChange }: { value: string; onChange(colour: string): void }) {
  const theme = useTheme();
  // A colour from an older version that is no longer offered still shows, so saving doesn't change it.
  const offered: readonly string[] = memberColours;
  const [first] = useState(value);
  const colours = offered.some((c) => c.toUpperCase() === first.toUpperCase()) ? offered : [...offered, first];
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="caption">Colour</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="Colour" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {colours.map((colour, index) => {
          const selected = colour.toUpperCase() === value.toUpperCase();
          return (
            <Pressable
              key={colour}
              accessibilityRole="radio"
              accessibilityLabel={COLOUR_NAMES[index] ?? 'The colour from before'}
              aria-checked={selected}
              onPress={() => onChange(colour)}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: colour,
                borderWidth: selected ? 3 : 0,
                borderColor: theme.colours.text,
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
