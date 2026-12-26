import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui';
import { formatLongDate, type TimelineDay } from '@/domain/timeline';
import { useTheme } from '@/theme';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Dots that fit in a day on the narrowest phones. */
const DOTS = 3;

interface MonthGridProps {
  /** Whole weeks, starting on a Monday. */
  days: TimelineDay[];
  /** Any day in the month shown. Days of other months are fainter. Leave out for a week. */
  month?: Date;
  today: Date;
  /** The day whose plans are on the page. */
  selected: Date;
  onOpenDay(day: Date): void;
}

/** A month or a week at a glance: tap a day to see its plans. */
export function MonthGrid({ days, month, today, selected, onOpenDay }: MonthGridProps) {
  const theme = useTheme();
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  return (
    <View style={{ gap: theme.spacing.xs }}>
      {/* Each day says its weekday itself. */}
      <View aria-hidden style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map((name) => (
          <AppText key={name} variant="caption" muted numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
            {name}
          </AppText>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0].date.getTime()} style={{ flexDirection: 'row' }}>
          {week.map(({ date, items }) => {
            const isToday = date.getTime() === today.getTime();
            const inMonth = !month || date.getMonth() === month.getMonth();
            const isSelected = date.getTime() === selected.getTime();
            const colours = [...new Set(items.map((i) => i.colour))].slice(0, DOTS);
            const plans = items.length === 0 ? 'nothing planned' : items.length === 1 ? '1 plan' : `${items.length} plans`;
            return (
              <Pressable
                key={date.getTime()}
                accessibilityRole="button"
                accessibilityLabel={`${isToday ? 'Today, ' : ''}${formatLongDate(date)}, ${plans}`}
                aria-pressed={isSelected}
                onPress={() => onOpenDay(date)}
                style={{
                  flex: 1,
                  minHeight: month ? 52 : 44,
                  alignItems: 'center',
                  paddingTop: theme.spacing.xs,
                  gap: month ? theme.spacing.xs : 2,
                }}>
                <View
                  style={{
                    minWidth: 30,
                    height: 30,
                    borderRadius: 15,
                    borderWidth: 2,
                    borderColor: isSelected ? theme.colours.primary : isToday ? theme.colours.primaryFill : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isToday ? theme.colours.primaryFill : 'transparent',
                  }}>
                  <AppText muted={!inMonth} colour={isToday ? theme.colours.primaryText : undefined} style={inMonth ? undefined : { fontSize: 13 }}>
                    {date.getDate()}
                  </AppText>
                </View>
                <View style={{ flexDirection: 'row', gap: 3, minHeight: 6 }}>
                  {colours.map((colour) => (
                    <View key={colour} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colour }} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
