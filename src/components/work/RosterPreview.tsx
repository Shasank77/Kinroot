import { useMemo } from 'react';
import { View } from 'react-native';

import { useNamesFor } from '@/components/family/useNamesFor';
import { AppText, Card, CardTitle, LoadingRows } from '@/components/ui';
import { useBusyBlocks, useIncome, useMembers, useMoney, useMyHousehold, useMyPlan, usePublicHolidays, useRegularShifts, useTimeOff, useWorkEntries } from '@/data/hooks';
import { can } from '@/domain/access';
import { dayRanges, LOOK_AHEAD_DAYS, sharedDaysOff, whoIsOff } from '@/domain/daysOff';
import { parseDate, toDateText } from '@/domain/eventInput';
import { totalIncome } from '@/domain/pay';
import { planIncludes } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
import type { RegularShiftInput } from '@/domain/regularShifts';
import { shiftKindAt, shiftsAfterSaving } from '@/domain/rosterPreview';
import { nextRoundStart, ROSTER_DAY_LABELS, rosterDayOn, ROSTER_SHIFT_LABELS, shiftsIn, type Roster, type RosterDay } from '@/domain/rosters';
import { coversDay } from '@/domain/timeOff';
import { formatDay, formatDayRange, formatLongDate } from '@/domain/timeline';
import { formatHours, summariseHours, workedOnly, type Job } from '@/domain/work';
import { formatMoney } from '@/domain/workInput';
import { useNow, useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

import { RosterSquare } from './RosterSquare';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKS = 5;
const PAY_DAYS = 28;

interface RosterPreviewProps {
  input: RegularShiftInput & { roster: Roster };
  job: Job;
  /** The saved roster being changed, whose shifts this one replaces. */
  shiftId?: string;
}

/** The next month of a roster before it's saved, with its hours, its pay and the days the family is off together. */
export function RosterPreview({ input, job, shiftId }: RosterPreviewProps) {
  const theme = useTheme();
  const today = useToday();
  const me = useMyHousehold().data?.me;
  const { currency } = useMoney();
  const showPay = planIncludes(useMyPlan().data ?? 'free', 'plus') && job.baseRate > 0;
  const { cycle } = input.roster;

  const firstDay = parseDate(input.startsOn)!;
  const from = firstDay > today ? firstDay : today;
  const monday = addDays(from, -((from.getDay() + 6) % 7));
  const lookTo = addDays(from, LOOK_AHEAD_DAYS);
  const round = { start: nextRoundStart(cycle, firstDay, from), end: addDays(nextRoundStart(cycle, firstDay, from), cycle.length) };
  const month = { start: from, end: addDays(from, PAY_DAYS) };

  const timeOff = useTimeOff(today).data;
  const holidays = usePublicHolidays(from, addDays(from, 2 * LOOK_AHEAD_DAYS)).data;
  const fromTime = from.getTime();
  const now = useNow().getTime();
  const own = useWorkEntries(addDays(from, -1), addDays(from, 2 * LOOK_AHEAD_DAYS));
  const ownWork = own.data;
  const saved = useRegularShifts().data?.find((s) => s.id === shiftId);
  const skipped = saved?.skipped;
  const savedStartsOn = saved?.startsOn;
  const shifts = useMemo(
    () =>
      shiftsAfterSaving({
        input,
        memberId: job.memberId,
        shiftId,
        skipped: skipped ?? [],
        savedStartsOn,
        own: ownWork ?? [],
        from: new Date(fromTime),
        days: 2 * LOOK_AHEAD_DAYS,
        now: new Date(now),
        offOn: (day) => {
          if (input.publicHolidays !== 'work' && holidays?.has(toDateText(day))) return input.publicHolidays;
          const off = timeOff?.find((t) => coversDay(t, day));
          return off ? (off.paid ? 'paid' : 'unpaid') : null;
        },
      }),
    [input, job.memberId, shiftId, skipped, savedStartsOn, ownWork, fromTime, now, holidays, timeOff],
  );

  // Pay is worked out minute by minute, so only for the days that are shown.
  const payEnd = Math.max(round.end.getTime(), month.end.getTime());
  const paid = useMemo(() => shifts.filter((s) => new Date(s.startsAt).getTime() < payEnd), [shifts, payEnd]);
  const { pays } = useIncome(showPay ? paid : undefined, from, new Date(payEnd));
  const summary = ({ start, end }: { start: Date; end: Date }) => {
    const { entries, totalHours } = summariseHours(shifts, start, end);
    const pay = pays ? `, about ${formatMoney(totalIncome(pays, shifts, start, end).total, currency)} before tax` : '';
    return `${entries} ${entries === 1 ? 'shift' : 'shifts'}, ${formatHours(totalHours)}${pay}`;
  };

  // The person's shifts from this roster, their other work, and what the rest of the household has on.
  const household = useBusyBlocks(addDays(from, -1), lookTo).data;
  const shared = useMemo(() => {
    if (!ownWork || !household || !me) return null;
    const others = household.filter((b) => b.memberId !== me.id);
    const mine = [...workedOnly(shifts), ...workedOnly(ownWork).filter((w) => !shiftId || w.regularShiftId !== shiftId)];
    const found = sharedDaysOff([...mine, ...others], new Date(fromTime), WEEKS * 7);
    return found.memberIds.includes(me.id) && found.memberIds.length > 1 ? found : null;
  }, [ownWork, household, me, shifts, shiftId, fromTime]);
  const names = useNamesFor(shared?.memberIds ?? []);
  const sharedDays = new Set(shared?.days.map((d) => d.getTime()));
  const soon = (shared?.days ?? []).filter((d) => d < month.end);
  const otherAdults = (useMembers().data ?? []).some((m) => m.kind === 'adult' && m.id !== me?.id);

  const single = shiftsIn(cycle).length === 1;
  const lastDay = input.endsOn ? parseDate(input.endsOn) : null;
  const shiftOn = new Map([...shifts].reverse().map((s) => [toDateText(new Date(s.startsAt)), s]));
  const dayOf = (date: Date): RosterDay | null => {
    // Last night's shift counts for this morning, but its square is before the month shown.
    if (date < from) return null;
    const shift = shiftOn.get(toDateText(date));
    if (shift && !shift.off) {
      const planned = rosterDayOn(cycle, firstDay, date);
      return planned === 'O' ? shiftKindAt(new Date(shift.startsAt)) : planned;
    }
    return lastDay && date > lastDay ? null : 'O';
  };

  // What was deleted or changed by hand isn't known until the person's work has loaded.
  if (own.isLoading) {
    return (
      <Card>
        <LoadingRows rows={5} />
      </Card>
    );
  }

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <CardTitle>{from.getTime() === today.getTime() ? 'Your next month' : `The month from ${formatDay(from)}`}</CardTitle>
      <View style={{ gap: theme.spacing.xs }}>
        <View aria-hidden style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
          {WEEKDAYS.map((name) => (
            <AppText key={name} variant="caption" muted numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
              {name}
            </AppText>
          ))}
        </View>
        {Array.from({ length: WEEKS }, (_, week) => (
          <View key={week} style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
            {Array.from({ length: 7 }, (_, i) => startOfDay(addDays(monday, week * 7 + i))).map((date) => {
              const day = dayOf(date);
              const together = sharedDays.has(date.getTime());
              const label = !day ? '' : day === 'O' ? ROSTER_DAY_LABELS.O : single ? 'On' : ROSTER_DAY_LABELS[day];
              const spoken = !day ? (date < from ? 'before this month' : 'after the last day') : day === 'O' ? 'off' : ROSTER_SHIFT_LABELS[day].toLowerCase();
              return (
                <View
                  key={date.getTime()}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`${formatLongDate(date)}, ${spoken}${together ? ', shared day off' : ''}`}
                  style={{ flex: 1 }}>
                  <RosterSquare day={day} number={date.getDate()} label={label} shared={together} />
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {shared ? (
        <View>
          <AppText variant="subtitle">
            {soon.length
              ? `${whoIsOff(names)} on ${soon.length} ${soon.length === 1 ? 'day' : 'days'} in these 4 weeks`
              : 'No shared days off in these 4 weeks'}
          </AppText>
          {soon.length ? <AppText muted>{`${dayRanges(soon).join(', ')}. They have a thicker edge above.`}</AppText> : null}
        </View>
      ) : otherAdults && can(me, 'workTimes', 'view') ? (
        <AppText variant="caption" muted>
          Once others in your household add their shifts, the days you’re all off show here.
        </AppText>
      ) : null}

      <View style={{ gap: theme.spacing.xs }}>
        <AppText variant="caption" muted>
          {`One rotation, ${formatDayRange(round.start, addDays(round.end, -1))}`}
        </AppText>
        <AppText variant="subtitle">{summary(round)}</AppText>
        <AppText variant="caption" muted>
          {`4 weeks, ${formatDayRange(month.start, addDays(month.end, -1))}`}
        </AppText>
        <AppText variant="subtitle">{summary(month)}</AppText>
        {pays && job.payType === 'hourly' ? (
          <AppText variant="caption" muted>
            {`This uses the job’s own rates, extra rates included.${cycle.length % 7 ? ' Weekends fall on different days each time, so rotations can pay differently.' : ''}`}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}
