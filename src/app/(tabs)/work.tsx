import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Button, Card, CardTitle, ErrorText, Screen, TierBadge } from '@/components/ui';
import { NextUpCard } from '@/components/work/NextUpCard';
import { RegularShiftsCard } from '@/components/work/RegularShiftsCard';
import { TaxEstimate } from '@/components/work/TaxEstimateCard';
import { TimeOffCard } from '@/components/work/TimeOffCard';
import { errorText, useAddWork, useAllJobs, useIncome, useJobs, useMoney, useMyHousehold, useMyPlan, useWorkEntries } from '@/data/hooks';
import { toDateText } from '@/domain/eventInput';
import { isPaidLeave, totalIncome } from '@/domain/pay';
import { canAddJob, planIncludes } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
import { taxCountryOf } from '@/domain/tax';
import { formatClock, formatDayLabel } from '@/domain/timeline';
import {
  copyableEntries,
  copyEntriesForward,
  earningsVary,
  ENTRY_KIND_LABELS,
  entryHours,
  formatHours,
  isAppWork,
  JOB_CHOICE_LABELS,
  jobChoice,
  payPeriodFor,
  payTypeLabel,
  summariseHours,
} from '@/domain/work';
import { formatMoney } from '@/domain/workInput';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** Monday of the week that holds the day. */
function weekStart(day: Date): Date {
  const d = startOfDay(day);
  return addDays(d, -((d.getDay() + 6) % 7));
}

export default function WorkScreen() {
  const theme = useTheme();
  const me = useMyHousehold().data?.me;
  const plan = useMyPlan().data ?? 'free';
  const jobs = useJobs();
  const allJobs = useAllJobs().data ?? jobs.data ?? [];
  const today = useToday();
  // Null follows this week, so the page moves on when a new week starts.
  const [pickedWeek, setPickedWeek] = useState<Date | null>(null);
  const week = pickedWeek ?? weekStart(today);
  const goToWeek = (day: Date) => setPickedWeek(day.getTime() === weekStart(today).getTime() ? null : day);
  const weekEnd = addDays(week, 7);

  // Load from the earliest pay period start so the summaries have what they need.
  const allPeriods = allJobs.map((job) => ({ job, period: payPeriodFor(today, job.payCycle, job.payCycleAnchor) }));
  const loadFrom = new Date(Math.min(addDays(week, -7).getTime(), ...allPeriods.map((p) => p.period.start.getTime())));
  const loadTo = new Date(Math.max(weekEnd.getTime(), ...allPeriods.map((p) => p.period.end.getTime())));
  const work = useWorkEntries(loadFrom, loadTo);
  const add = useAddWork();
  const showIncome = planIncludes(plan, 'plus');
  const pays = useIncome(showIncome ? work.data : undefined, loadFrom, loadTo);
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
  const jobById = new Map(allJobs.map((j) => [j.id, j]));
  const thisWeek = entries.filter((e) => new Date(e.startsAt) >= week && new Date(e.startsAt) < weekEnd);
  const active = new Set((jobs.data ?? []).map((j) => j.id));
  // An archived job stays listed while this pay period has work for it.
  const periods = allPeriods.filter(
    ({ job, period }) => active.has(job.id) || summariseHours(entries.filter((e) => e.jobId === job.id), period.start, period.end).entries > 0,
  );
  // Archived jobs take no new work, so they aren't copied.
  const lastWeek = copyableEntries(entries).filter((e) => active.has(e.jobId) && new Date(e.startsAt) >= addDays(week, -7) && new Date(e.startsAt) < week);
  const todaySummary = summariseHours(entries, today, addDays(today, 1));
  const weekSummary = summariseHours(entries, week, weekEnd);
  const jobCount = jobs.data?.length ?? 0;
  const isThisWeek = week.getTime() === weekStart(today).getTime();
  const weekPay = totalIncome(pays ?? [], entries, week, weekEnd).total;

  return (
    <Screen title="Work" subtitle="Jobs, clients, hours and income">
      <NextUpCard />

      <Card>
        <CardTitle>Hours</CardTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.spacing.xl, rowGap: theme.spacing.sm }}>
          <Stat label="Today" value={formatHours(todaySummary.totalHours)} />
          <Stat label={week.getTime() === weekStart(today).getTime() ? 'This week' : 'That week'} value={formatHours(weekSummary.totalHours)} />
        </View>
        {periods.map(({ job, period }) => (
          <AppText key={job.id} variant="caption" muted>
            {job.name}: {formatHours(summariseHours(entries.filter((e) => e.jobId === job.id), period.start, period.end).totalHours)} this
            pay period ({formatDayLabel(period.start)} to {formatDayLabel(addDays(period.end, -1))})
          </AppText>
        ))}
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Earlier week" onPress={() => goToWeek(addDays(week, -7))} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText colour={theme.colours.primary}>‹ Earlier</AppText>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityHint="Go to this week" onPress={() => setPickedWeek(null)}>
          <CardTitle>Week of {formatDayLabel(week)}</CardTitle>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Later week" onPress={() => goToWeek(addDays(week, 7))} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText colour={theme.colours.primary}>Later ›</AppText>
        </Pressable>
      </View>

      <Card>
        <CardTitle>Work log</CardTitle>
        {work.error ? <ErrorText variant="body">{errorText(work.error)}</ErrorText> : null}
        {work.isLoading ? <AppText muted>Loading…</AppText> : null}
        {!work.isLoading && thisWeek.length === 0 ? <AppText muted>Nothing logged this week.</AppText> : null}
        {thisWeek.map((entry) => {
          const job = jobById.get(entry.jobId);
          const start = new Date(entry.startsAt);
          const estimate = payById.get(entry.id);
          // Earnings that differ each time are asked for, not shown as $0.
          const noEarnings = !!job && earningsVary(job) && entry.fixedAmount === null;
          const askEarnings = noEarnings && !entry.off && (entry.status === 'done' || new Date(entry.endsAt) < new Date());
          const paidLeave = !!job && isPaidLeave(entry, job);
          const amount = noEarnings || (entry.off && !paidLeave) ? null : estimate !== undefined ? formatMoney(estimate, currency) : entry.fixedAmount !== null ? formatMoney(entry.fixedAmount, currency) : null;
          return (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/work/[id]', params: { id: entry.id, date: toDateText(start) } })}
              style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center', minHeight: 48 }}>
              <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: job?.colour ?? theme.colours.border }} />
              <View style={{ flex: 1 }}>
                <AppText>{job?.name ?? 'Archived job'}</AppText>
                <AppText variant="caption" muted>
                  {formatDayLabel(start)} · {formatClock(start)} to {formatClock(new Date(entry.endsAt))}
                  {job && isAppWork(job) ? '' : ` · ${entry.regularShiftId ? 'Regular shift' : ENTRY_KIND_LABELS[entry.kind]}`}
                  {entry.breakMinutes ? ` · ${entry.breakMinutes} min break` : ''}
                </AppText>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                {entry.off ? <AppText muted>{paidLeave ? 'Off, paid' : 'Off'}</AppText> : <AppText>{formatHours(entryHours(entry))}</AppText>}
                {amount ? <AppText variant="caption" muted>{amount}</AppText> : null}
                {askEarnings ? <AppText variant="caption" colour={theme.colours.primary}>Add earnings</AppText> : null}
                {entry.status === 'done' ? <AppText variant="caption" colour={theme.colours.success}>Worked</AppText> : null}
              </View>
            </Pressable>
          );
        })}
        <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
          {jobCount > 0 ? (
            <Button
              label="Add work"
              onPress={() => router.push({ pathname: '/work/new', params: { date: toDateText(week.getTime() === weekStart(today).getTime() ? today : week) } })}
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

      {jobCount > 0 ? <RegularShiftsCard jobs={jobById} /> : null}
      <TimeOffCard asksPaid={!!jobs.data?.some((j) => j.kind === 'employer')} />

      <Card>
        <CardTitle>Jobs and clients</CardTitle>
        {jobCount === 0 && !jobs.isLoading ? <AppText muted>Add a job to start logging work: an employer, a client, rideshare, delivery or freelance work.</AppText> : null}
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
          <Button label="Add a job or client" variant="secondary" onPress={() => router.push('/job/new')} />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
            <TierBadge tier={plan === 'free' ? 'plus' : 'pro'} />
            <AppText variant="caption" muted style={{ flex: 1 }}>
              {plan === 'free' ? 'Plus allows up to 5 jobs or clients.' : 'Pro allows unlimited jobs and clients.'}
            </AppText>
          </View>
        )}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <CardTitle>{showTax ? 'Estimated taxable income' : 'Estimated gross income'}</CardTitle>
          {showIncome ? null : <TierBadge tier="plus" />}
        </View>
        {!showIncome ? (
          <AppText muted>Plus shows your expected gross income, with weekend, afternoon, night and holiday rates. In Australia and the United States it also shows your estimated taxable income, tax and income after tax.</AppText>
        ) : !pays ? (
          <AppText muted>Working it out…</AppText>
        ) : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.spacing.xl, rowGap: theme.spacing.sm }}>
              <Stat label="Gross today" value={formatMoney(totalIncome(pays, entries, today, addDays(today, 1)).total, currency)} />
              <Stat label={isThisWeek ? 'Gross this week' : 'Gross that week'} value={formatMoney(weekPay, currency)} />
            </View>
            {periods.map(({ job, period }) => (
              <AppText key={job.id} variant="caption" muted>
                {job.name}: {formatMoney(totalIncome(pays.filter((p) => p.jobId === job.id), entries, period.start, period.end).total, currency)} this pay period
              </AppText>
            ))}
            <AppText variant="caption" muted>
              Gross income, before tax, from your rates and the hours logged. Check your payslip for what you are actually paid.
            </AppText>
            <TaxEstimate weekEnd={addDays(weekStart(today), 7)} weekPay={isThisWeek ? weekPay : 0} />
          </>
        )}
      </Card>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View>
      <AppText variant="display" colour={theme.colours.primary}>
        {value}
      </AppText>
      <AppText variant="caption" muted>
        {label}
      </AppText>
    </View>
  );
}
