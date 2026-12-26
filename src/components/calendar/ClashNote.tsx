import { SymbolView } from '@/components/ui/SymbolView';
import { useEffect } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { useMyPlan, useTimeline } from '@/data/hooks';
import { clashLines, findClashes } from '@/domain/clashes';
import { planIncludes } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
import type { TimelineItem } from '@/domain/timeline';
import { announce } from '@/lib/announce';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

const HEADS_UP = 'On at the same time. You can still save.';

interface ClashNoteProps {
  /** Missing while the form has a wrong date or time. */
  time: { start: Date; end: Date | null } | null;
  /** Whose time to look at. */
  memberIds: string[];
  /** Picks out the plan being changed, so it isn't compared with itself. */
  isOwn?: (item: TimelineItem) => boolean;
}

/** Says what else is on at the same time. Only a heads-up: the plan can still be saved. Part of Pro. */
export function ClashNote({ time, memberIds, isOwn }: ClashNoteProps) {
  const theme = useTheme();
  const plan = useMyPlan().data ?? 'free';
  const today = useToday();
  const day = startOfDay(time?.start ?? today);
  const { items } = useTimeline(day, addDays(day, 2));
  // A repeating plan keeps its first date, which may be long gone.
  const lines =
    time && day >= today && planIncludes(plan, 'pro') ? clashLines(findClashes(time, memberIds, items ?? [], isOwn)) : [];
  const text = lines.join('. ');
  useEffect(() => {
    if (text) announce(`${HEADS_UP} ${text}`);
  }, [text]);

  if (!lines.length) return null;
  return (
    <View
      role="alert"
      style={{
        flexDirection: 'row',
        gap: theme.spacing.sm,
        padding: theme.spacing.md,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colours.accentSoft,
      }}>
      <SymbolView
        name={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
        tintColor={theme.colours.text}
        size={20}
      />
      <View style={{ flex: 1 }}>
        <AppText variant="caption">{HEADS_UP}</AppText>
        {lines.map((line, i) => (
          <AppText key={i}>{line}</AppText>
        ))}
      </View>
    </View>
  );
}
