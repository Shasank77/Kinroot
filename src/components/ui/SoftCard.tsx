import type { ReactNode } from 'react';
import { View } from 'react-native';

import { softEdge, softFill, useTheme } from '@/theme';

interface SoftCardProps {
  /** Whose it is, or which job: stronger on the edge, faint on the card. */
  colour: string;
  children: ReactNode;
}

/** One plan as a soft card in that colour. Small text on it uses softMuted, softPrimary or softSuccess. */
export function SoftCard({ colour, children }: SoftCardProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        borderRadius: theme.radii.md,
        borderWidth: 1,
        borderColor: softEdge(colour, theme.scheme),
        backgroundColor: softFill(colour, theme.scheme),
        paddingVertical: theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
      }}>
      {children}
    </View>
  );
}
