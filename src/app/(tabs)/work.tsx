import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { LoadState, type Loading } from '@/components/LoadState';
import { AddButton } from '@/components/AddButton';
import { AppText, Button, Card, CardTitle, Columns, ErrorText, ICONS, LinkRow, OnNow, Picture, Screen, SoftCard, SymbolView, TierBadge } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { TaxEstimate } from '@/components/work/TaxEstimateCard';
import { TimeOffCard } from '@/components/work/TimeOffCard';
import { WorkTiles } from '@/components/work/WorkTiles';
import {
  errorText,
  useAddWork,
  useAllJobs,
  useIncome,
  useJobs,
  useMoney,
  useMyHousehold,
  useMyPlan,
  useRegularShifts,
  useTimeOff,
  useWorkAhead,
  useWorkEntries,
} from '@/data/hooks';
import { parseDate, toDateText } from '@/domain/eventInput';
import { isPaidLeave, periodIncome } from '@/domain/pay';
import { canAddJob, planIncludes } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
import { describeRegularShift } from '@/domain/regularShifts';
import { taxCountryOf } from '@/domain/tax';
import { describeTimeOffDates } from '@/domain/timeOff';
import { formatClock, formatDay, formatDayLabel } from '@/domain/timeline';
import {
  copyableEntries,
  copyEntriesForward,
  earningsVary,
  ENTRY_KIND_LABELS,
  entryHours,
  formatHours,
  isAppWork,
  isWorked,
  isWorkOn,
  JOB_CHOICE_LABELS,
  jobChoice,
  payPeriodFor,
  payTypeLabel,
  splitHours,
  summariseHours,
} from '@/domain/work';
import { formatMoney } from '@/domain/workInput';
import { PageSection, useSectionRef } from '@/lib/revealError';
import { useNow, useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** Figures older than this say they are being updated. */
const OLD_MS = 60_000;

/** Monday of the week that holds the day. */
function weekStart(day: Date): Date {
  const d = startOfDay(day);
  return addDays(d, -((d.getDay() + 6) % 7));
}

export default function WorkScreen() {
  const theme = useTheme();
  const shiftsPart = useSectionRef();
  const incomePart = useSectionRef();
  const me = useMyHousehold().data?.me;
  const plan = useMyPlan().data ?? 'free';
  const jobs = useJobs();
  const everyJob = useAllJobs();
  const allJobs = everyJob.data ?? jobs.data ?? [];
  const today = useToday();
  // So a shift moves from planned to done while the page is open.
  const now = useNow();
  // Null follows this week, so the page moves on when a new week starts.
  const [pickedWeek, setPickedWeek] = useState<Date | null>(null);
  const week = pickedWeek ?? weekStart(today);
  const goToWeek = (day: Date) => setPickedWeek(day.getTime() === weekStart(today).getTime() ? null : day);
  const weekEnd = addDays(week, 7);

  // Load from the earliest pay period start so the summaries have what they need.
  const allPeriods = allJobs.map((job) => ({ job, period: payPeriodFor(today, job.payCycle, job.payCycleAnchor) }));
  const workRange = (monday: Date) => ({
    from: new Date(Math.min(addDays(monday, -7).getTime(), ...allPeriods.map((p) => p.period.start.getTime()))),
    to: new Date(Math.max(addDays(monday, 7).getTime(), ...allPeriods.map((p) => p.period.end.getTime()))),
  });
  const { from: loadFrom, to: loadTo } = workRange(week);
  const work = useWorkEntries(loadFrom, loadTo);
  const add = useAddWork();
  // The weeks on either side, with the days this page loads around them.
  useWorkAhead(
    [7, -7].map((days) => workRange(addDays(week, days))),
    everyJob.data ? work.dataUpdatedAt : 0,
  );
  const regular = useRegularShifts();
  const running = (regular.data ?? []).filter((shift) => !shift.endsOn || (parseDate(shift.endsOn) ?? today) >= today);
  const timeOff = useTimeOff(today);
  const showIncome = planIncludes(plan, 'plus');
  const { pays, error: payError } = useIncome(showIncome ? work.data : undefined, loadFrom, loadTo);
  const { country, currency } = useMoney();
  const showTax = taxCountryOf(country) !== null;
  const payById = new Map((pays ?? []).map((p) => [p.entryId, p.amount]));

  if (me && me.kind !== 'adult') {
    return (
      <Screen title="Work" subtitle="Jobs, clients, hours and income">
        <Card>
          <AppText muted>Work tracking is for adults in the household.</AppText>
        </Card>
      </Screen>
    );
  }

  const entries = work.data ?? [];
  // Figures from an earlier visit show while the new ones load, so say they may change.
  const updating = !!work.data && work.isFetching && now.getTime() - work.dataUpdatedAt > OLD_MS;
  const jobById = new Map(allJobs.map((j) => [j.id, j]));
  const thisWeek = entries.filter((e) => new Date(e.startsAt) >= week && new Date(e.startsAt) < weekEnd);
  const active = new Set((jobs.data ?? []).map((j) => j.id));
  // An archived job stays listed while this pay period has work for it.
  const periods = allPeriods.filter(
    ({ job, period }) =>
      active.has(job.id) ||
      summariseHours(
        entries.filter((e) => e.jobId === job.id),
        period.start,
        period.end,
      ).entries > 0,
  );
  // Archived jobs take no new work, so they aren't copied.
  const lastWeek = copyableEntries(entries).filter((e) => active.has(e.jobId) && new Date(e.startsAt) >= addDays(week, -7) && new Date(e.startsAt) < week);
  const weekHours = splitHours(entries, week, weekEnd, now);
  const jobCount = jobs.data?.length ?? 0;
  const isThisWeek = week.getTime() === weekStart(today).getTime();
  const todayPay = periodIncome(pays ?? [], entries, { start: today, end: addDays(today, 1) }, now);
  const weekPay = periodIncome(pays ?? [], entries, { start: week, end: weekEnd }, now);
  const money = (amount: number) => formatMoney(amount, currency);

  const jobsCard = (
    <Card>
      <CardTitle icon="work">Jobs and clients</CardTitle>
      <LoadState of={[jobs]} />
      {everyJob.data?.length === 0 ? <Picture name="work" /> : null}
      {jobs.data?.length === 0 ? <AppText muted>Add a job to start logging work: an employer, a client, rideshare, delivery or freelance work.</AppText> : null}
      {jobs.data?.map((job) => (
        <Pressable
          key={job.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/job/[id]', params: { id: job.id } })}
          style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center', minHeight: 48 }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: job.colour }} />
          <View style={{ flex: 1 }}>
            <AppText>{job.name}</AppText>
            <AppText variant="caption" muted>
              {JOB_CHOICE_LABELS[jobChoice(job)]} · {payTypeLabel(job)}
              {job.baseRate ? ` · ${formatMoney(job.baseRate, currency)}${job.payType === 'hourly' ? ' an hour' : ''}` : ''}
            </AppText>
          </View>
        </Pressable>
      ))}
      {canAddJob(plan, jobCount) ? (
        <Button label="Add a job or client" variant={jobCount === 0 ? 'primary' : 'secondary'} onPress={() => router.push('/job/new')} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
          <TierBadge tier={plan === 'free' ? 'plus' : 'pro'} />
          <AppText variant="caption" muted style={{ flex: 1 }}>
            {plan === 'free' ? 'Plus allows up to 5 jobs or clients.' : 'Pro allows unlimited jobs and clients.'}
          </AppText>
        </View>
      )}
    </Card>
  );

  // Someone who never added a job has no hours or income to show yet.
  if (everyJob.data?.length === 0) {
    return (
      <Screen title="Work" subtitle="Jobs, clients, hours and income" floating={<AddButton />}>
        {jobsCard}
        <TimeOffCard asksPaid={false} />
      </Screen>
    );
  }

  const nothing = (amount: Split) => amount.soFar === 0 && amount.planned === 0;

  return (
    <Screen title="Work" subtitle="Jobs, clients, hours and income" columns floating={<AddButton date={toDateText(isThisWeek ? today : week)} />}>
      <WorkTiles shifts={shiftsPart} income={incomePart} onThisWeek={() => setPickedWeek(null)} showPay={showIncome} />
      <Columns
        parts={[
          {
            key: 'week',
            node: (
              <PageSection ref={shiftsPart} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Earlier week"
                  onPress={() => goToWeek(addDays(week, -7))}
                  style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
                  <SymbolView name={ICONS.earlier} tintColor={theme.colours.primary} size={20} />
                  <AppText colour={theme.colours.primary}>Earlier</AppText>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityHint="Go to this week" onPress={() => setPickedWeek(null)} style={{ flexShrink: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
                  <CardTitle style={{ textAlign: 'center' }}>Week of {formatDay(week)}</CardTitle>
                  {isThisWeek ? null : (
                    <AppText variant="caption" colour={theme.colours.primary}>
                      Back to this week
                    </AppText>
                  )}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Later week"
                  onPress={() => goToWeek(addDays(week, 7))}
                  style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
                  <AppText colour={theme.colours.primary}>Later</AppText>
                  <SymbolView name={ICONS.later} tintColor={theme.colours.primary} size={20} />
                </Pressable>
              </PageSection>
            ),
          },
          {
            key: 'log',
            node: (
              <Card>
                <CardTitle icon="hours">Work log</CardTitle>
                <LoadState of={[work, everyJob]} />
                {/* This week's hours are in the tile at the top. */}
                {work.data && !isThisWeek && thisWeek.length ? <AppText muted>{soFarText(weekHours, formatHours)}</AppText> : null}
                {work.data && thisWeek.length === 0 ? <AppText muted>Nothing logged this week.</AppText> : null}
                {(everyJob.data ? thisWeek : []).map((entry) => {
                  const job = jobById.get(entry.jobId);
                  const start = new Date(entry.startsAt);
                  const estimate = payById.get(entry.id);
                  // Earnings that differ each time are asked for, not shown as $0.
                  const noEarnings = !!job && earningsVary(job) && entry.fixedAmount === null;
                  const askEarnings = noEarnings && !entry.off && isWorked(entry, now);
                  const paidLeave = !!job && isPaidLeave(entry, job);
                  const amount =
                    noEarnings || (entry.off && !paidLeave)
                      ? null
                      : estimate !== undefined
                        ? formatMoney(estimate, currency)
                        : entry.fixedAmount !== null
                          ? formatMoney(entry.fixedAmount, currency)
                          : null;
                  return (
                    <Pressable
                      key={entry.id}
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: '/work/[id]', params: { id: entry.id, date: toDateText(start) } })}>
                      <SoftCard colour={job?.colour ?? theme.colours.border}>
                        <View style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center', minHeight: 44 }}>
                          <View style={{ flex: 1 }}>
                            <AppText>{job?.name ?? 'Archived job'}</AppText>
                            <AppText variant="caption" colour={theme.colours.softMuted}>
                              {formatDayLabel(start)} · {formatClock(start)} to {formatClock(new Date(entry.endsAt))}
                              {job && isAppWork(job) ? '' : ` · ${entry.regularShiftId ? 'Regular shift' : ENTRY_KIND_LABELS[entry.kind]}`}
                              {entry.breakMinutes ? ` · ${entry.breakMinutes} min break` : ''}
                            </AppText>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            {entry.off ? <AppText colour={theme.colours.softMuted}>{paidLeave ? 'Off, paid' : 'Off'}</AppText> : <AppText style={theme.figures}>{formatHours(entryHours(entry))}</AppText>}
                            {amount ? (
                              <AppText variant="caption" colour={theme.colours.softMuted} style={theme.figures}>
                                {amount}
                              </AppText>
                            ) : null}
                            {askEarnings ? (
                              <AppText variant="caption" colour={theme.colours.softPrimary}>
                                Add earnings
                              </AppText>
                            ) : null}
                            {entry.status === 'done' ? (
                              <AppText variant="caption" colour={theme.colours.softSuccess}>
                                Worked
                              </AppText>
                            ) : null}
                            {isWorkOn(entry, now) ? (
                              <OnNow />
                            ) : !entry.off && !isWorked(entry, now) ? (
                              <AppText variant="caption" colour={theme.colours.softMuted}>
                                Planned
                              </AppText>
                            ) : null}
                          </View>
                        </View>
                      </SoftCard>
                    </Pressable>
                  );
                })}
                <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
                  {jobCount > 0 ? (
                    <Button
                      label="Add work"
                      onPress={() =>
                        router.push({ pathname: '/work/new', params: { date: toDateText(week.getTime() === weekStart(today).getTime() ? today : week) } })
                      }
                    />
                  ) : null}
                  {thisWeek.length === 0 && lastWeek.length > 0 ? (
                    <Button
                      label={`Copy last week (${lastWeek.length} ${lastWeek.length === 1 ? 'entry' : 'entries'})`}
                      variant="secondary"
                      loading={add.isPending}
                      onPress={() => add.mutate(copyEntriesForward(lastWeek, allJobs))}
                    />
                  ) : null}
                  {add.error ? <ErrorText>{errorText(add.error)}</ErrorText> : null}
                </View>
              </Card>
            ),
          },
          {
            key: 'hours',
            side: true,
            node:
              work.data && periods.length ? (
                <Card>
                  <CardTitle icon="calendar">Hours by pay period</CardTitle>
                  {periods.map(({ job, period }) => (
                    <View key={job.id}>
                      <AppText>{job.name}</AppText>
                      <AppText variant="caption" muted>
                        {soFarText(
                          splitHours(
                            entries.filter((e) => e.jobId === job.id),
                            period.start,
                            period.end,
                            now,
                          ),
                          formatHours,
                        )}{' '}
                        · {formatDay(period.start)} to {formatDay(addDays(period.end, -1))}
                      </AppText>
                    </View>
                  ))}
                </Card>
              ) : null,
          },
          {
            key: 'income',
            side: true,
            node: (
              <PageSection ref={incomePart}>
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <CardTitle icon="money">{showTax ? 'Estimated income' : 'Estimated income before tax'}</CardTitle>
                    {showIncome ? updating ? <AppText variant="caption" muted>Updating…</AppText> : null : <TierBadge tier="plus" />}
                  </View>
                  {!showIncome ? (
                    <AppText muted>
                      Plus shows your expected pay, with weekend, afternoon, night and holiday rates. In Australia and the United States it also shows your
                      estimated taxable income, tax and income after tax.
                    </AppText>
                  ) : !pays ? (
                    work.error || everyJob.error || payError ? (
                      <ErrorText variant="body">{errorText(work.error ?? everyJob.error ?? payError)}</ErrorText>
                    ) : (
                      <AppText muted>Working it out…</AppText>
                    )
                  ) : (
                    <TaxEstimate
                      weekEnd={addDays(weekStart(today), 7)}
                      week={{ label: isThisWeek ? 'This week' : 'That week', pay: weekPay.soFar + weekPay.planned, planned: weekPay.planned > 0 }}
                      gross={
                        nothing(weekPay) ? null : <Stat label={isThisWeek ? 'This week, before tax' : 'That week, before tax'} amount={weekPay} format={money} />
                      }
                      notes={
                        <>
                          {nothing(todayPay) ? null : (
                            <AppText variant="caption" muted>
                              Today: {soFarText(todayPay, money)} before tax
                            </AppText>
                          )}
                          {periods.map(({ job, period }) => (
                            <AppText key={job.id} variant="caption" muted>
                              {job.name}:{' '}
                              {soFarText(
                                periodIncome(
                                  pays.filter((p) => p.jobId === job.id),
                                  entries,
                                  period,
                                  now,
                                ),
                                money,
                              )}{' '}
                              before tax this pay period
                            </AppText>
                          ))}
                          <AppText variant="caption" muted>
                            Pay before tax comes from your rates and the hours logged. Planned work counts once it’s over. Check your payslip for what you are
                            actually paid.
                          </AppText>
                        </>
                      }
                    />
                  )}
                </Card>
              </PageSection>
            ),
          },
          {
            key: 'repeats',
            node: (
              <Card style={{ gap: 0 }}>
                <CardTitle>Shifts and time off</CardTitle>
                {jobCount > 0 ? (
                  <LinkRow
                    icon={{ ios: 'repeat', android: 'repeat', web: 'repeat' }}
                    title="Regular shifts"
                    detail={
                      regular.data === undefined
                        ? notLoaded(regular)
                        : running.length
                          ? running.map((shift) => `${jobById.get(shift.jobId)?.name ?? 'Archived job'}, ${describeRegularShift(shift)}`).join('; ')
                          : 'Set up weekly shifts or a rotating roster'
                    }
                    onPress={() => router.push(regular.data?.length === 0 ? '/regular-shift/new' : '/regular-shift')}
                  />
                ) : null}
                <LinkRow
                  icon={{ ios: 'beach.umbrella', android: 'beach_access', web: 'beach_access' }}
                  title="Days off and holidays"
                  detail={
                    timeOff.data === undefined
                      ? notLoaded(timeOff)
                      : timeOff.data.length
                        ? describeTimeOffDates(timeOff.data[0], today) + (timeOff.data.length > 1 ? ` and ${timeOff.data.length - 1} more` : '')
                        : 'Plan a day off or a holiday'
                  }
                  onPress={() => router.push(timeOff.data?.length === 0 ? '/time-off/new' : '/time-off')}
                />
              </Card>
            ),
          },
          { key: 'jobs', node: jobsCard },
        ]}
      />
    </Screen>
  );
}

interface Split {
  soFar: number;
  planned: number;
}

function soFarText({ soFar, planned }: Split, format: (n: number) => string): string {
  return planned > 0 ? `${format(soFar)} so far, ${format(planned)} more planned` : format(soFar);
}

/** For a row whose list hasn't loaded, so it never reads as if there were none. */
function notLoaded({ error, fetchStatus }: Loading): string {
  if (error) return 'Couldn’t be loaded';
  return fetchStatus === 'paused' ? 'This shows when you’re back online' : ' ';
}

/** What's done in large figures and what's still planned in small text under it. Until something is done, the plan leads. */
function Stat({ label, amount, format }: { label: string; amount: Split; format: (n: number) => string }) {
  const theme = useTheme();
  const onlyPlanned = amount.soFar === 0 && amount.planned > 0;
  return (
    <View>
      <AppText variant="display" colour={theme.colours.primary}>
        {format(onlyPlanned ? amount.planned : amount.soFar)}
      </AppText>
      <AppText variant="caption" muted>
        {onlyPlanned ? `${label}, planned` : label}
      </AppText>
      {!onlyPlanned && amount.planned > 0 ? (
        <AppText variant="caption" muted>
          {`${format(amount.planned)} more planned`}
        </AppText>
      ) : null}
    </View>
  );
}
