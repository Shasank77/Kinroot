import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, ICONS, SymbolView } from '@/components/ui';
import { planIcon } from '@/domain/planIcon';
import { formatClock, type TimelineItem } from '@/domain/timeline';
import { markOn, softFill, textOn, useTheme } from '@/theme';

/** How wide the shapes and the line through them are. */
export const RAIL_WIDTH = 44;

/** Room for "12:30 pm" down the left. */
const TIME_WIDTH = 64;

/** The shortest line between two shapes. */
const GAP = 12;

const ICON = 22;

/** A plan's shape grows with its length, less and less, so a long shift doesn't fill the screen. */
const MOST = 104;
const SLOWS_AT = 90;

export function shapeHeight(minutes: number): number {
  return Math.round(RAIL_WIDTH + MOST * (1 - Math.exp(-minutes / SLOWS_AT)));
}

interface PlanRailProps {
  item: TimelineItem;
  /** When it starts, down the left. Left out where the plan says it itself. */
  time?: string;
  /** False when the row says the time itself. */
  timeSpoken: boolean;
  height: number;
  /** How much of it is over, from 0 to 1. */
  passed: number;
  /** Set on the plan that is on now, to point at the time. */
  now?: Date;
  /** Nothing comes after it. */
  last: boolean;
  children: ReactNode;
}

/** One plan on the day's line: its time, a shape in its colour that fills as time passes, and what it is. */
export function PlanRail({ item, time, timeSpoken, height, passed, now, last, children }: PlanRailProps) {
  const theme = useTheme();
  const soft = softFill(item.colour, theme.scheme);
  const icon = (colour: string) => (
    <View style={{ position: 'absolute', top: (height - ICON) / 2, left: (RAIL_WIDTH - ICON) / 2 }}>
      <SymbolView name={ICONS[planIcon(item)]} tintColor={colour} size={ICON} />
    </View>
  );
  // "Until 7:00 am" takes two lines. Now goes under the time, however tall that is.
  const timeBottom = theme.spacing.xs + (time?.startsWith('Until') ? 2 : 1) * theme.type.caption.lineHeight;
  const nowTop = Math.min(height - 18, passed * height - 9);
  return (
    <View style={{ flexDirection: 'row' }}>
      {time ? (
        <View aria-hidden={!timeSpoken} importantForAccessibility={timeSpoken ? 'auto' : 'no-hide-descendants'} style={{ width: TIME_WIDTH, paddingTop: theme.spacing.xs, paddingRight: theme.spacing.xs }}>
          <AppText variant="caption" muted={passed === 1}>
            {time}
          </AppText>
          {now ? (
            <AppText variant="caption" colour={theme.colours.primary} style={{ marginTop: Math.max(0, nowTop - timeBottom) }}>
              Now
            </AppText>
          ) : null}
        </View>
      ) : null}
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: RAIL_WIDTH }}>
        <View style={{ height, borderRadius: RAIL_WIDTH / 2, overflow: 'hidden', backgroundColor: soft }}>
          {icon(markOn(item.colour, soft))}
          {/* The part that is over, with the same icon on top so it can be read on both. */}
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: passed * height, overflow: 'hidden', backgroundColor: item.colour }}>
            {icon(textOn(item.colour))}
          </View>
        </View>
        {last ? null : <Line colour={passed === 1 ? item.colour : undefined} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, paddingLeft: theme.spacing.sm, paddingBottom: last ? 0 : GAP }}>{children}</View>
    </View>
  );
}

function Line({ colour }: { colour?: string }) {
  const theme = useTheme();
  return <View style={{ flex: 1, minHeight: GAP, width: 3, alignSelf: 'center', backgroundColor: colour ?? theme.colours.border }} />;
}

/** Where the day is up to, between two plans. */
export function NowLine({ now, aside, last }: { now: Date; aside: boolean; last: boolean }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={`Now, ${formatClock(now)}`} style={{ flexDirection: 'row' }}>
      {aside ? (
        <AppText variant="caption" colour={theme.colours.primary} style={{ width: TIME_WIDTH }}>
          Now
        </AppText>
      ) : null}
      <View style={{ width: RAIL_WIDTH, alignItems: 'center' }}>
        <View style={{ width: 12, height: 12, marginVertical: 3, borderRadius: 6, backgroundColor: theme.colours.primary }} />
        {last ? null : <Line />}
      </View>
      <View style={{ flex: 1, height: 18, justifyContent: 'center', paddingLeft: theme.spacing.sm }}>
        {aside ? (
          <View style={{ height: 2, borderRadius: 1, backgroundColor: theme.colours.primary }} />
        ) : (
          <AppText variant="caption" colour={theme.colours.primary}>
            Now
          </AppText>
        )}
      </View>
    </View>
  );
}
