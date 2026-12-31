import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { planTime, type TimelineItem } from '@/domain/timeline';
import { useTheme } from '@/theme';

/** Plans that fit beside the date. */
const SHOWN = 3;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface DateCardProps {
  today: Date;
  /** The person's own plans still to come today (see stillToCome). Undefined while they load. */
  plans: TimelineItem[] | undefined;
  /** What tapping a plan does, if anything. */
  onOpen(item: TimelineItem): (() => void) | undefined;
}

/** Today's date with the person's next plans beside it. */
export function DateCard({ today, plans, onOpen }: DateCardProps) {
  const theme = useTheme();
  const tile = theme.colours.tiles.mint;
  const shown = plans?.slice(0, SHOWN) ?? [];
  const more = (plans?.length ?? 0) - shown.length;
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: theme.spacing.md,
        minHeight: 128,
        padding: theme.spacing.md,
        borderRadius: theme.radii.lg,
        backgroundColor: tile.fill,
      }}>
      <View style={{ minWidth: 88, justifyContent: 'space-between', gap: theme.spacing.sm, paddingLeft: theme.spacing.xs }}>
        <AppText variant="display" colour={tile.text}>
          {`${today.getDate()} ${MONTHS[today.getMonth()]}`}
        </AppText>
        <AppText variant="caption" colour={tile.muted}>
          {WEEKDAYS[today.getDay()]}
        </AppText>
      </View>
      <View style={{ flex: 1, minWidth: 0, justifyContent: 'center', gap: theme.spacing.xs }}>
        {plans && plans.length === 0 ? (
          <AppText colour={tile.muted} style={{ textAlign: 'center' }}>
            Nothing more planned for you today.
          </AppText>
        ) : null}
        {shown.map((item) => {
          const time = item.late ? 'Late' : planTime(item, today);
          const open = onOpen(item);
          return (
            <Pressable
              key={item.key}
              accessibilityRole={open ? 'button' : undefined}
              accessibilityLabel={`${item.title}, ${time}`}
              disabled={!open}
              onPress={open}
              style={{
                flexDirection: 'row',
                gap: theme.spacing.sm,
                minHeight: 48,
                padding: 6,
                borderRadius: theme.radii.md,
                backgroundColor: theme.colours.surface,
              }}>
              {/* Beside the first line of the name. */}
              <View style={{ width: 10, height: 10, marginTop: 5, marginLeft: 2, borderRadius: 5, backgroundColor: item.colour }} />
              <View style={{ flex: 1, minWidth: 0, justifyContent: 'center' }}>
                <AppText numberOfLines={2} style={{ lineHeight: 20 }}>
                  {item.title}
                </AppText>
                <AppText variant="caption" muted numberOfLines={1}>
                  {time}
                </AppText>
              </View>
            </Pressable>
          );
        })}
        {more > 0 ? (
          <AppText variant="caption" colour={tile.muted}>
            {`and ${more} more`}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
