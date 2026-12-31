import { router } from 'expo-router';
import { Pressable } from '@/components/ui/Press';
import { can, canTickStep, isPrimaryHolder, visibleTabs } from '@/domain/access';
import { SymbolView } from '@/components/ui/SymbolView';
import { useMemo, useState } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';

import { BriefCard } from '@/components/brief/BriefCard';
import { BriefLines, BriefReminder } from '@/components/brief/BriefLines';
import { AddButton } from '@/components/AddButton';
import { WhatsNewCard } from '@/components/help/WhatsNewCard';
import { RoutineSteps } from '@/components/family/RoutineSteps';
import { TasksCard } from '@/components/family/TasksCard';
import { GetStartedCard } from '@/components/help/GetStartedCard';
import { NoticesCard } from '@/components/notices/NoticesCard';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { TimelineList, type TimelineTicks } from '@/components/calendar/TimelineList';
import { WeekStrip } from '@/components/calendar/WeekStrip';
import { DateCard } from '@/components/today/DateCard';
import { GlanceTiles } from '@/components/today/GlanceTiles';
import { Greeting } from '@/components/today/Greeting';
import { AppText, Card, CardTitle, ChoiceChips, Columns, Disclosure, ErrorText, FaceSwitcher, LoadingRows, Screen } from '@/components/ui';
import { useBrief, useTodaysBrief } from '@/data/brief';
import { errorText, useAllJobs, useMembers, useMyHousehold, useMyPlan, usePeople, usePlanChecks, useRoutineChecks, useRoutines, useTasks, useTimeline, useTimelineAhead, useToggleCheck, useTogglePlanStep, useToggleTask, useWorkEntries } from '@/data/hooks';
import { toDateText } from '@/domain/eventInput';
import { withFamilyPlans } from '@/domain/familyPlans';
import { addMonths, formatMonth, monthGrid } from '@/domain/month';
import { canTickPlan, planTarget, tickedSteps } from '@/domain/planSteps';
import { addDays } from '@/domain/recurrence';
import { canTickTask } from '@/domain/tasks';
import { PLANS } from '@/domain/plans';
import { filterByMember, formatDayLabel, formatDayRange, groupByDay, stillToCome, type TimelineDay, type TimelineItem } from '@/domain/timeline';
import { isText, useSaved } from '@/lib/saved';
import { useNow, useToday } from '@/lib/useNow';
import { useSwipe } from '@/lib/useSwipe';
import { useTheme } from '@/theme';

type View_ = 'day' | 'week' | 'month';

/** Leaves sideways swipes to the page, while up and down still scrolls. */
const SWIPES = Platform.OS === 'web' ? ({ touchAction: 'pan-y' } as unknown as ViewStyle) : undefined;

export default function TodayScreen() {
  const theme = useTheme();
  const [view, setView] = useState<View_>('day');
  const today = useToday();
  // Null follows today, so the page moves on when the day changes.
  const [picked, setPicked] = useState<Date | null>(null);
  const anchor = picked ?? today;
  const goTo = (day: Date) => setPicked(day.getTime() === today.getTime() ? null : day);
  const myHousehold = useMyHousehold().data;
  const me = myHousehold?.me;
  // Kept for next time, on this device.
  const whose = useSaved(me ? `kinroot-whose-plans-${me.id}` : null, isText);
  // Without the Family tab, the person's tasks show here instead.
  const familyHidden = !!me && !visibleTabs(me, isPrimaryHolder(myHousehold?.household, me)).has('family');
  const plan = useMyPlan().data ?? 'free';
  const memberQuery = useMembers();
  const members = useMemo(() => memberQuery.data ?? [], [memberQuery.data]);

  // Someone who has left the household since is nobody's choice any more.
  const person = members.length > 1 && members.some((m) => m.id === whose.value) ? whose.value! : null;

  const grid = monthGrid(anchor);
  // Weeks start on Monday.
  const monday = addDays(anchor, -((anchor.getDay() + 6) % 7));
  const days = view === 'day' ? 1 : view === 'week' ? 7 : grid.days;
  const from = view === 'day' ? anchor : view === 'week' ? monday : grid.from;
  const to = addDays(from, days);
  // A day has its week above it, so the whole week is loaded.
  const loadFrom = view === 'month' ? grid.from : monday;
  const loadDays = view === 'month' ? grid.days : 7;
  const { brief, error: briefError } = useBrief(view === 'week' ? 'week' : 'day', view === 'month' ? today : from);
  const todays = useTodaysBrief();
  const timeline = useTimeline(loadFrom, addDays(loadFrom, loadDays));
  useTimelineAhead(loadFrom, loadDays, view !== 'month' && !!timeline.items);
  const move = (to: 'earlier' | 'later') => {
    const steps = to === 'later' ? 1 : -1;
    if (view !== 'month') return goTo(addDays(anchor, steps * days));
    const month = addMonths(anchor, steps);
    // Back in this month, Day and Week show today again.
    goTo(month.getTime() === addMonths(today, 0).getTime() ? today : month);
  };
  const swipe = useSwipe(move);
  const people = usePeople();
  const now = useNow();
  // The date card is always about today, whichever day is picked under it.
  const todaysPlans = useTimeline(today, addDays(today, 1));
  // From yesterday, for a night shift that is still on.
  const myWork = useWorkEntries(addDays(today, -1), addDays(today, 1)).data;
  const jobs = useAllJobs().data;
  const peopleById = useMemo(() => new Map((people ?? []).map((p) => [p.id, p])), [people]);
  const tasks = useTasks();
  const routines = useRoutines();
  // The rest of the plans still show if tasks or routines can't be loaded.
  const familyError = tasks.error ?? routines.error ?? todaysPlans.error ?? (brief ? null : briefError) ?? (todays.brief ? null : todays.error);
  const plansFor = (first: Date, count: number) =>
    groupByDay(
      filterByMember(
        withFamilyPlans(timeline.items ?? [], { tasks: tasks.data ?? [], routines: routines.data ?? [], people: people ?? [] }, { from: first, days: count, today }),
        person,
      ),
      first,
      count,
    );
  const grouped = plansFor(from, days);
  // In this week, the days that are over fold away so the list starts at today.
  const past = view === 'week' && today < to ? grouped.filter((day) => day.date < today && today >= from) : [];
  const coming = grouped.slice(past.length);

  const checks = useRoutineChecks(today).data ?? [];
  const toggleTask = useToggleTask();
  const toggleCheck = useToggleCheck(today);
  // A day earlier too, for a plan that runs past midnight.
  const planChecks = usePlanChecks(addDays(loadFrom, -1), addDays(loadFrom, loadDays)).data ?? [];
  const toggleStep = useTogglePlanStep();
  const tickError = toggleTask.error ?? toggleCheck.error ?? toggleStep.error;
  const taskById = new Map((tasks.data ?? []).map((t) => [t.id, t]));
  const routineById = new Map((routines.data ?? []).map((r) => [r.id, r]));
  const ticksFor = (day: Date): TimelineTicks => ({
    canTickTask: (id) => {
      const task = taskById.get(id);
      return !!task && canTickTask(task, me);
    },
    onToggleTask: (id, done) => toggleTask.mutate({ id, done }),
    plan: (item) => ({
      ticked: tickedSteps(item, planChecks),
      canTick: canTickPlan(me, item),
      onToggle: (step, done) => {
        const target = planTarget(item);
        if (target) toggleStep.mutate({ target, onDate: toDateText(item.start), step, done });
      },
    }),
    routine: (id) => {
      const routine = routineById.get(id);
      if (!routine || day.getTime() !== today.getTime()) return undefined;
      const ticked = new Set(checks.map((c) => c.routineItemId));
      return {
        done: routine.items.filter((i) => ticked.has(i.id)).length,
        steps: (
          <RoutineSteps
            routine={routine}
            people={peopleById}
            checks={checks}
            canTick={(item) => canTickStep(me, routine, item)}
            onToggle={(itemId, done) => toggleCheck.mutate({ itemId, done })}
          />
        ),
      };
    },
  });

  const isToday = view === 'day' && anchor.getTime() === today.getTime();
  const title = view === 'day' ? formatDayLabel(anchor) : view === 'month' ? formatMonth(anchor) : formatDayRange(from, addDays(to, -1));
  /** Another day, week or month is on the page, so the title offers the way back. */
  const isElsewhere = view === 'day' ? !isToday : view === 'week' ? today < from || today >= to : formatMonth(anchor) !== formatMonth(today);
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });
  const nextPlans =
    me && todaysPlans.items && people && !tasks.isLoading
      ? stillToCome(withFamilyPlans(todaysPlans.items, { tasks: tasks.data ?? [], routines: [], people }, { from: today, days: 1, today }), me.id, now)
      : undefined;
  /** The person's own shift, which is named after its job beside the date. */
  const shiftOf = (item: TimelineItem) => (item.kind === 'work' ? myWork?.find((w) => !w.off && new Date(w.startsAt).getTime() === item.start.getTime()) : undefined);
  const jobName = (item: TimelineItem) => jobs?.find((j) => j.id === shiftOf(item)?.jobId)?.name;
  const openPlan = (item: TimelineItem) => {
    const { eventId, activityId, workoutId, taskId, timeOffId } = item;
    const shift = shiftOf(item);
    if (eventId) return () => openEvent(eventId);
    if (activityId) return () => router.push({ pathname: '/activity/[id]', params: { id: activityId } });
    if (workoutId) return () => router.push({ pathname: '/workout/[id]', params: { id: workoutId } });
    if (taskId) return () => router.push({ pathname: '/task/[id]', params: { id: taskId } });
    if (timeOffId) return () => router.push({ pathname: '/time-off/[id]', params: { id: timeOffId } });
    if (shift) return () => router.push({ pathname: '/work/[id]', params: { id: shift.id, date: toDateText(item.start) } });
    return undefined;
  };

  const dayCard = (day: TimelineDay) => (
    <View key={day.date.getTime()} style={{ gap: theme.spacing.sm }}>
      {view === 'day' ? null : <CardTitle>{formatDayLabel(day.date)}</CardTitle>}
      <TimelineList
        items={day.items}
        day={day.date}
        people={peopleById}
        ticks={ticksFor(day.date)}
        onOpenEvent={openEvent}
        onOpenActivity={(id) => router.push({ pathname: '/activity/[id]', params: { id } })}
        onOpenWorkout={(id) => router.push({ pathname: '/workout/[id]', params: { id } })}
        onOpenTask={(id) => router.push({ pathname: '/task/[id]', params: { id } })}
        onOpenRoutine={can(me, 'routines', 'edit') ? (id) => router.push({ pathname: '/routine/[id]', params: { id } }) : undefined}
        onOpenTimeOff={me ? { memberId: me.id, open: (id) => router.push({ pathname: '/time-off/[id]', params: { id } }) } : undefined}
        // One day already has the button under it.
        onAddEvent={
          view !== 'day' && day.date >= today && can(me, 'calendar', 'edit')
            ? () => router.push({ pathname: '/event/new', params: { date: toDateText(day.date) } })
            : undefined
        }
        compact={view === 'week'}
        emptyPicture={view === 'day'}
        emptyText={isToday ? 'Nothing planned today.' : 'Nothing planned.'}
      />
    </View>
  );

  /** Days with dots for what is on them. Routines run most days, so they have none. */
  const withDots = (list: TimelineDay[]) => list.map((day) => ({ ...day, items: day.items.filter((i) => i.kind !== 'routine') }));
  const loading = timeline.isLoading || tasks.isLoading || routines.isLoading;
  const addOn = view === 'week' ? (from < today && today < to ? today : from) : anchor;

  return (
    <Screen title="Today" header={<Greeting name={me?.name} parts={todays.greeting} />} columns action={<SearchButton />} floating={<AddButton date={toDateText(addOn)} memberId={person ?? undefined} />}>
      <Columns
        parts={[
          {
            key: 'glance',
            side: true,
            node: (
              <View style={{ gap: theme.spacing.md }}>
                <DateCard today={today} plans={nextPlans?.map((item) => ({ ...item, title: jobName(item) ?? item.title }))} onOpen={openPlan} />
                <GlanceTiles />
                {todays.brief?.sections.length ? (
                  <Disclosure label="Today’s full brief">
                    <Card>
                      <BriefLines brief={todays.brief} />
                      <BriefReminder enabled={me?.briefEnabled ?? true} briefTime={me?.briefTime ?? '06:00'} full={PLANS[plan].tier !== 'free'} />
                    </Card>
                  </Disclosure>
                ) : null}
              </View>
            ),
          },
          { key: 'notices', side: true, node: <NoticesCard /> },
          { key: 'start', side: true, node: <GetStartedCard /> },
          { key: 'tasks', side: true, node: familyHidden ? <TasksCard /> : null },
          // Above the days, so it never comes between them and their plans.
          { key: 'new', side: true, node: <WhatsNewCard /> },
          {
            key: 'days',
            node: (
              <View {...swipe} style={{ ...SWIPES, gap: theme.spacing.sm }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.xs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <NavButton to="earlier" onPress={() => move('earlier')} />
                    <Pressable accessibilityRole="button" accessibilityHint="Go to today" onPress={() => setPicked(null)} style={{ minHeight: 44, justifyContent: 'center' }}>
                      <AppText variant="subtitle">{title}</AppText>
                      {isElsewhere ? (
                        <AppText variant="caption" colour={theme.colours.primary}>
                          Back to today
                        </AppText>
                      ) : null}
                    </Pressable>
                    <NavButton to="later" onPress={() => move('later')} />
                  </View>
                  <ChoiceChips<View_>
                    label="Show a day, a week or a month"
                    hideLabel
                    value={view}
                    onChange={setView}
                    options={[
                      { value: 'day', label: 'Day' },
                      { value: 'week', label: 'Week' },
                      { value: 'month', label: 'Month' },
                    ]}
                  />
                </View>
                {view === 'day' ? <WeekStrip days={withDots(plansFor(monday, 7))} today={today} selected={anchor} onOpenDay={goTo} /> : null}
              </View>
            ),
          },
          {
            key: 'brief',
            // Today's own is at the top of the page.
            node:
              view !== 'month' && !isToday && (brief || !briefError) ? (
                <BriefCard title={view === 'day' ? 'Day brief' : 'Week brief'} brief={brief} />
              ) : null,
          },
          {
            key: 'whose',
            node:
              members.length > 1 ? (
                <FaceSwitcher label="Whose plans" members={members} selected={person} onChange={(id) => whose.save(id)} />
              ) : null,
          },
          {
            key: 'errors',
            node: (
              <>
                {familyError && !timeline.error ? <ErrorText variant="body">{errorText(familyError)}</ErrorText> : null}
                {tickError ? <ErrorText variant="body">{errorText(tickError)}</ErrorText> : null}
              </>
            ),
          },
          {
            key: 'plans',
            node: timeline.error ? (
              <ErrorText variant="body">{errorText(timeline.error)}</ErrorText>
            ) : loading || whose.value === undefined ? (
              <Card>
                <LoadingRows rows={5} />
              </Card>
            ) : (
              <View {...swipe} style={{ ...SWIPES, gap: theme.spacing.lg }}>
                {view === 'month' ? (
                  <Card>
                    <MonthGrid days={withDots(grouped)} month={anchor} today={today} selected={anchor} onOpenDay={goTo} />
                  </Card>
                ) : null}
                {past.length > 0 ? (
                  <Disclosure
                    label={past.length === 1 ? '1 earlier day' : `${past.length} earlier days`}
                    summary={formatDayRange(past[0].date, past[past.length - 1].date).replace(/^(.*) to \1 /, '$1 ')}>
                    <View style={{ gap: theme.spacing.lg }}>{past.map(dayCard)}</View>
                  </Disclosure>
                ) : null}
                {(view === 'month' ? plansFor(anchor, 1) : coming).map(dayCard)}
              </View>
            ),
          },
        ]}
      />
    </Screen>
  );
}

function SearchButton() {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Search"
      onPress={() => router.push('/search')}
      style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
      <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} tintColor={theme.colours.primary} size={24} />
    </Pressable>
  );
}

function NavButton({ to, onPress }: { to: 'earlier' | 'later'; onPress(): void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={to === 'earlier' ? 'Earlier' : 'Later'}
      onPress={onPress}
      style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
      <SymbolView
        name={
          to === 'earlier'
            ? { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }
            : { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }
        }
        tintColor={theme.colours.primary}
        size={24}
      />
    </Pressable>
  );
}
