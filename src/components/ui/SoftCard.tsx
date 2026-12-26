import type { ReactNode } from 'react';
import { View } from 'react-native';

import { softFill, useTheme } from '@/theme';

interface SoftCardProps {
  /** Whose it is, or which job: the edge, and faintly the card. */
  colour: string;
  /** Over already, so it steps back. */
  faded?: boolean;
  children: ReactNode;
}

/** One plan as a soft card with a coloured edge. Small text on it uses softMuted, softPrimary or softSuccess. */
export function SoftCard({ colour, faded, children }: SoftCardProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        borderRadius: theme.radii.md,
        overflow: 'hidden',
        backgroundColor: faded ? theme.colours.surface : softFill(colour, theme.scheme),
      }}>
      <View style={{ width: 6, backgroundColor: colour, opacity: faded ? 0.4 : 1 }} />
      <View style={{ flex: 1, minWidth: 0, paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md }}>{children}</View>
    </View>
  );
}
