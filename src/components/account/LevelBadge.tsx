import { SymbolView, type SymbolViewProps } from '@/components/ui/SymbolView';
import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { LEVEL_LABELS, type PermissionLevel } from '@/domain/access';
import { useTheme } from '@/theme';

const ICONS: Record<PermissionLevel, SymbolViewProps['name']> = {
  none: { ios: 'lock', android: 'lock', web: 'lock' },
  own: { ios: 'person', android: 'person', web: 'person' },
  view: { ios: 'eye', android: 'visibility', web: 'visibility' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
};

/** What someone can do in one area. The icon, the word and the fill each tell Edit from the rest, so colour isn't needed. */
export function LevelBadge({ level }: { level: PermissionLevel }) {
  const theme = useTheme();
  const canEdit = level === 'edit';
  const front = canEdit ? theme.colours.primaryText : theme.colours.text;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.xs,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.xs,
        borderRadius: theme.radii.pill,
        borderWidth: 1,
        borderColor: canEdit ? theme.colours.primaryFill : theme.colours.outline,
        backgroundColor: canEdit ? theme.colours.primaryFill : 'transparent',
      }}>
      <SymbolView name={ICONS[level]} tintColor={front} size={16} />
      <AppText variant="caption" colour={front}>
        {LEVEL_LABELS[level]}
      </AppText>
    </View>
  );
}
