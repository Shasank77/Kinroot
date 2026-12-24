import { Pressable, View } from 'react-native';

import { memberColours, useTheme } from '@/theme';

import { AppText } from './AppText';

/** Read out by screen readers, in the order of memberColours. */
const COLOUR_NAMES = ['Teal', 'Amber', 'Coral', 'Violet', 'Sky blue', 'Green'];

export function ColourPicker({ value, onChange }: { value: string; onChange(colour: string): void }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="caption">Colour</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="Colour" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {memberColours.map((colour, index) => {
          const selected = colour.toUpperCase() === value.toUpperCase();
          return (
            <Pressable
              key={colour}
              accessibilityRole="radio"
              accessibilityLabel={COLOUR_NAMES[index]}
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
