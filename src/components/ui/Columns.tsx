import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { useWide } from '@/theme/useWide';

interface ColumnsProps {
  /** Every part of the page, in the order a phone shows them. `side` ones go on the right of a computer. */
  parts: { key: string; side?: boolean; node: ReactNode }[];
}

/** One column on a phone, and two on a computer. */
export function Columns({ parts }: ColumnsProps) {
  const theme = useTheme();
  const wide = useWide();
  const shown = (list: ColumnsProps['parts']) => list.map(({ key, node }) => <Fragment key={key}>{node}</Fragment>);
  if (!wide) return shown(parts);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.xl }}>
      <View style={{ flex: 3, minWidth: 0, gap: theme.spacing.lg }}>{shown(parts.filter((p) => !p.side))}</View>
      <View style={{ flex: 2, minWidth: 0, gap: theme.spacing.lg }}>{shown(parts.filter((p) => p.side))}</View>
    </View>
  );
}
