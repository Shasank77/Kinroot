import { View } from 'react-native';

import { AppText, Card, CardTitle } from '@/components/ui';
import { useBusyBlocks, useMyHousehold } from '@/data/hooks';
import { dayRanges, LOOK_AHEAD_DAYS, sharedDaysOff, whoIsOff } from '@/domain/daysOff';
import { addDays } from '@/domain/recurrence';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

import { useNamesFor } from './useNamesFor';

const DAYS = 28;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The days everyone who works is off. Only for people who can see others' work times, and once shifts are known. */
export function DaysOffCard() {
  const today = useToday();
  const me = useMyHousehold().data?.me;
  const work = useBusyBlocks(addDays(today, -1), addDays(today, LOOK_AHEAD_DAYS)).data;
  const { memberIds, days } = sharedDaysOff(work ?? [], today, DAYS);
  const names = useNamesFor(memberIds);
  // One's own days off are on Work already.
  if (memberIds.length === 0 || (memberIds.length === 1 && memberIds[0] === me?.id)) return null;
  const ranges = dayRanges(days);
  return (
    <Card>
      <CardTitle icon="dayOff">{memberIds.length > 1 ? 'Days off together' : 'Days off'}</CardTitle>
      {ranges.length ? (
        <>
          <AppText>{`${whoIsOff(names)} on the marked days. Next: ${ranges[0]}.`}</AppText>
          <OffCalendar today={today} days={days} label={ranges.join(', ')} />
        </>
      ) : (
        <AppText>{`No ${memberIds.length > 1 ? 'shared ' : ''}days off in the next 4 weeks.`}</AppText>
      )}
      <AppText variant="caption" muted>
        From the shifts in Kinroot, for the next 4 weeks. The morning after a night shift doesn’t count.
      </AppText>
    </Card>
  );
}

/** Whole weeks from this Monday, with the days off filled in. Read out as one list of dates. */
function OffCalendar({ today, days, label }: { today: Date; days: Date[]; label: string }) {
  const theme = useTheme();
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const last = addDays(today, DAYS - 1);
  const off = new Set(days.map((d) => d.getTime()));
  const weeks: Date[][] = [];
  for (let first = monday; first <= last; first = addDays(first, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(first, i)));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Days off: ${label}`} style={{ gap: theme.spacing.xs }}>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map((name) => (
          <AppText key={name} variant="caption" muted numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
            {name}
          </AppText>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={week[0].getTime()} style={{ flexDirection: 'row' }}>
          {week.map((day, column) => {
            const isOff = off.has(day.getTime());
            const outside = day < today || day > last;
            // The month is named where it starts.
            const names = day.getDate() === 1 || (row === 0 && column === 0);
            return (
              <View key={day.getTime()} style={{ flex: 1, paddingHorizontal: 2 }}>
                <View
                  style={{
                    height: 40,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: theme.radii.sm,
                    backgroundColor: isOff ? theme.colours.primaryFill : 'transparent',
                    borderWidth: day.getTime() === today.getTime() ? 2 : 0,
                    borderColor: theme.colours.primary,
                  }}>
                  {names ? (
                    <AppText variant="caption" colour={isOff ? theme.colours.primaryText : theme.colours.textMuted} style={{ fontSize: 11, lineHeight: 13 }}>
                      {MONTHS[day.getMonth()]}
                    </AppText>
                  ) : null}
                  <AppText variant={isOff ? 'subtitle' : 'body'} colour={isOff ? theme.colours.primaryText : theme.colours.textMuted} style={{ lineHeight: 20, opacity: outside ? 0.5 : 1 }}>
                    {day.getDate()}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
