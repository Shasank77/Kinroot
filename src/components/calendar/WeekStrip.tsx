import { useWindowDimensions, View } from 'react-native';

import { AppText, ICONS, SymbolView } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { planIcon } from '@/domain/planIcon';
import { formatDay, formatLongDate, type TimelineDay, type TimelineItem } from '@/domain/timeline';
import { textOn, useTheme } from '@/theme';

import { plansText } from './MonthGrid';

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
            <DayIcons items={items} edge={isSelected ? theme.colours.primaryFill : theme.colours.surface} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Icons that fit under a day, and on phones narrower than 360. */
const ICONS_SHOWN = 3;
const ICONS_NARROW = 2;

/** What a day's first plans are, small and overlapping. The button says how many there are. */
function DayIcons({ items, edge }: { items: TimelineItem[]; edge: string }) {
  const narrow = useWindowDimensions().width < 360;
  return (
    <View style={{ flexDirection: 'row', minHeight: 16 }}>
      {items.slice(0, narrow ? ICONS_NARROW : ICONS_SHOWN).map((item, index) => (
        <View
          key={item.key}
          style={{ width: 16, height: 16, marginLeft: index ? -4 : 0, borderRadius: 8, borderWidth: 1, borderColor: edge, alignItems: 'center', justifyContent: 'center', backgroundColor: item.colour }}>
          <SymbolView name={ICONS[planIcon(item)]} tintColor={textOn(item.colour)} size={11} />
        </View>
      ))}
    </View>
  );
}
