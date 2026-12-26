import { router } from 'expo-router';
import { can, canTickStep, isPrimaryHolder, visibleTabs } from '@/domain/access';
import { SymbolView } from '@/components/ui/SymbolView';
import { useMemo, useState } from 'react';
import { Platform, Pressable, View, type ViewStyle } from 'react-native';

import { BriefCard } from '@/components/brief/BriefCard';
import { AddButton } from '@/components/AddButton';
import { WhatsNewCard } from '@/components/help/WhatsNewCard';
import { RoutineSteps } from '@/components/family/RoutineSteps';
import { TasksCard } from '@/components/family/TasksCard';
import { GetStartedCard } from '@/components/help/GetStartedCard';
import { NoticesCard } from '@/components/notices/NoticesCard';
import { MonthGrid } from '@/components/calendar/MonthGrid';
import { TimelineList, type TimelineTicks } from '@/components/calendar/TimelineList';
import { AppText, Card, CardTitle, ChoiceChips, Columns, Disclosure, ErrorText, LoadingRows, MemberChips, Screen } from '@/components/ui';
import { useBrief } from '@/data/brief';
import { errorText, useMembers, useMyHousehold, useMyPlan, usePeople, useRoutineChecks, useRoutines, useTasks, useTimeline, useTimelineAhead, useToggleCheck, useToggleTask } from '@/data/hooks';
import { toDateText } from '@/domain/eventInput';
import { withFamilyPlans } from '@/domain/familyPlans';
import { addMonths, formatMonth, monthGrid } from '@/domain/month';
import { addDays } from '@/domain/recurrence';
import { canTickTask } from '@/domain/tasks';
import { PLANS } from '@/domain/plans';
import { filterByMember, formatDayLabel, formatLongDate, formatDayRange, groupByDay, type TimelineDay } from '@/domain/timeline';
import { useBriefRead } from '@/lib/briefRead';
import { isText, useSaved } from '@/lib/saved';
import { useToday } from '@/lib/useNow';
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
  const peopleById = useMemo(() => new Map((people ?? []).map((p) => [p.id, p])), [people]);
  const tasks = useTasks();
  const routines = useRoutines();
  // The rest of the plans still show if tasks or routines can't be loaded.
  const familyError = tasks.error ?? routines.error ?? (brief ? null : briefError);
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

  const { read, setRead } = useBriefRead(me?.id, `${view}:${toDateText(from)}`);
  const checks = useRoutineChecks(today).data ?? [];
  const toggleTask = useToggleTask();
  const toggleCheck = useToggleCheck(today);
  const tickError = toggleTask.error ?? toggleCheck.error;
  const taskById = new Map((tasks.data ?? []).map((t) => [t.id, t]));
  const routineById = new Map((routines.data ?? []).map((r) => [r.id, r]));
  const ticksFor = (day: Date): TimelineTicks => ({
    canTickTask: (id) => {
      const task = taskById.get(id);
      return !!task && canTickTask(task, me);
    },
    onToggleTask: (id, done) => toggleTask.mutate({ id, done }),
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
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });

  const dayCard = (day: TimelineDay) => (
    <Card key={day.date.getTime()}>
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
        emptyPicture={view === 'day'}
        emptyText={isToday ? 'Nothing planned today.' : 'Nothing planned.'}
      />
    </Card>
  );

  /** Days with dots for what is on them. Routines run most days, so they have none. */
  const withDots = (list: TimelineDay[]) => list.map((day) => ({ ...day, items: day.items.filter((i) => i.kind !== 'routine') }));
  const loading = timeline.isLoading || tasks.isLoading || routines.isLoading;
  const addOn = view === 'week' ? (from < today && today < to ? today : from) : anchor;

  return (
    <Screen title="Today" subtitle={formatLongDate(today)} columns action={<SearchButton />} floating={<AddButton date={toDateText(addOn)} memberId={person ?? undefined} />}>
      <Columns
        parts={[
          { key: 'notices', side: true, node: <NoticesCard /> },
          { key: 'start', side: true, node: <GetStartedCard /> },
          { key: 'tasks', side: true, node: familyHidden ? <TasksCard /> : null },
          {
            key: 'days',
            node: (
              <View {...swipe} style={{ ...SWIPES, gap: theme.spacing.sm }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.xs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <NavButton to="earlier" onPress={() => move('earlier')} />
                    <Pressable accessibilityRole="button" accessibilityHint="Go to today" onPress={() => setPicked(null)} style={{ minHeight: 44, justifyContent: 'center' }}>
                      <AppText variant="subtitle">{title}</AppText>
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
                {view === 'day' ? <MonthGrid days={withDots(plansFor(monday, 7))} today={today} selected={anchor} onOpenDay={goTo} /> : null}
              </View>
            ),
          },
          {
            key: 'brief',
            side: true,
            node:
              view !== 'month' && (brief || !briefError) ? (
                <BriefCard
                  title={isToday ? 'MORNING BRIEF' : view === 'day' ? 'DAY BRIEF' : 'WEEK BRIEF'}
                  view={view}
                  brief={read === undefined ? undefined : brief}
                  read={!!read}
                  onRead={setRead}
                  enabled={me?.briefEnabled ?? true}
                  briefTime={me?.briefTime ?? '06:00'}
                  full={PLANS[plan].tier !== 'free'}
                />
              ) : null,
          },
          // After the brief, so an update never pushes the day away.
          { key: 'new', side: true, node: <WhatsNewCard /> },
          {
            key: 'whose',
            node:
              members.length > 1 ? (
                <MemberChips label="Whose plans" members={members} selected={person ? [person] : []} mode="single" everyone oneRow onChange={([id]) => whose.save(id ?? null)} />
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
