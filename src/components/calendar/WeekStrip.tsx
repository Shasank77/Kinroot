import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui';
import { formatDay, formatLongDate, type TimelineDay } from '@/domain/timeline';
import { useTheme } from '@/theme';

import { DayDots, plansText } from './MonthGrid';

interface WeekStripProps {
  /** The seven days, from Monday. */
  days: TimelineDay[];
  today: Date;
  /** The day whose plans are on the page. */
  selected: Date;
  onOpenDay(day: Date): void;
}

/** A week as a row of round buttons: tap a day to see its plans. */
export function WeekStrip({ days, today, selected, onOpenDay }: WeekStripProps) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
      {days.map(({ date, items }) => {
        const isToday = date.getTime() === today.getTime();
        const isSelected = date.getTime() === selected.getTime();
        const colour = isSelected ? theme.colours.primaryText : isToday ? theme.colours.primary : undefined;
        return (
          <Pressable
            key={date.getTime()}
            accessibilityRole="button"
            accessibilityLabel={`${isToday ? 'Today, ' : ''}${formatLongDate(date)}, ${plansText(items.length)}`}
            aria-pressed={isSelected}
            onPress={() => onOpenDay(date)}
            style={{
              flex: 1,
              minHeight: 72,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              borderRadius: theme.radii.pill,
              borderWidth: isToday && !isSelected ? 2 : 1,
              borderColor: isSelected ? theme.colours.primaryFill : isToday ? theme.colours.primary : theme.colours.border,
              backgroundColor: isSelected ? theme.colours.primaryFill : theme.colours.surface,
            }}>
            <AppText variant="subtitle" colour={colour}>
              {date.getDate()}
            </AppText>
            <AppText variant="caption" muted colour={colour} numberOfLines={1}>
              {formatDay(date).slice(0, 3)}
            </AppText>
            <DayDots items={items} colour={isSelected ? theme.colours.primaryText : undefined} />
          </Pressable>
        );
      })}
    </View>
  );
}
