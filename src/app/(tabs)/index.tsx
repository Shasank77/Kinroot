import { router } from 'expo-router';
import { can, isPrimaryHolder, visibleTabs } from '@/domain/access';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BriefCard } from '@/components/brief/BriefCard';
import { TasksCard } from '@/components/family/TasksCard';
import { GetStartedCard } from '@/components/help/GetStartedCard';
import { NoticesCard } from '@/components/notices/NoticesCard';
import { TimelineList } from '@/components/calendar/TimelineList';
import { AppText, Button, Card, CardTitle, ChoiceChips, ErrorText, MemberChips, Screen } from '@/components/ui';
import { useBrief } from '@/data/brief';
import { errorText, useMembers, useMyHousehold, useMyPlan, usePeople, useRoutines, useTasks, useTimeline } from '@/data/hooks';
import { toDateText } from '@/domain/eventInput';
import { withFamilyPlans } from '@/domain/familyPlans';
import { addDays } from '@/domain/recurrence';
import { PLANS } from '@/domain/plans';
import { filterByMember, formatDayLabel, formatLongDate, formatDayRange, groupByDay } from '@/domain/timeline';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

type View_ = 'day' | 'week';

export default function TodayScreen() {
  const theme = useTheme();
  const [view, setView] = useState<View_>('day');
  const today = useToday();
  // Null follows today, so the page moves on when the day changes.
  const [picked, setPicked] = useState<Date | null>(null);
  const anchor = picked ?? today;
  const goTo = (day: Date) => setPicked(day.getTime() === today.getTime() ? null : day);
  const [person, setPerson] = useState<string[]>([]);
  const myHousehold = useMyHousehold().data;
  const me = myHousehold?.me;
  // Without the Family tab, the person's tasks show here instead.
  const familyHidden = !!me && !visibleTabs(me, isPrimaryHolder(myHousehold?.household, me)).has('family');
  const plan = useMyPlan().data ?? 'free';
  const memberQuery = useMembers();
  const members = useMemo(() => memberQuery.data ?? [], [memberQuery.data]);

  const days = view === 'day' ? 1 : 7;
  const from = view === 'day' ? anchor : addDays(anchor, -((anchor.getDay() + 6) % 7)); // weeks start on Monday
  const to = addDays(from, days);
  const { brief, error: briefError } = useBrief(view, from);
  const timeline = useTimeline(from, to);
  const people = usePeople();
  const names = useMemo(() => new Map((people ?? []).map((p) => [p.id, p.name])), [people]);
  const tasks = useTasks();
  const routines = useRoutines();
  // The rest of the plans still show if tasks or routines can't be loaded.
  const familyError = tasks.error ?? routines.error ?? (brief ? null : briefError);
  const everything = withFamilyPlans(
    timeline.items ?? [],
    { tasks: tasks.data ?? [], routines: routines.data ?? [], people: people ?? [] },
    { from, days, today },
  );
  const items = filterByMember(everything, person[0] ?? null);
  const grouped = groupByDay(items, from, days);

  const isToday = view === 'day' && anchor.getTime() === today.getTime();
  const title = view === 'day' ? formatDayLabel(anchor) : formatDayRange(from, addDays(to, -1));
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });

  return (
    <Screen title="Today" subtitle={formatLongDate(today)}>
      <NoticesCard />
      <GetStartedCard />
      {familyHidden ? <TasksCard /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <NavButton to="earlier" onPress={() => goTo(addDays(anchor, -days))} />
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Go to today"
            onPress={() => setPicked(null)}
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText variant="subtitle">{title}</AppText>
          </Pressable>
          <NavButton to="later" onPress={() => goTo(addDays(anchor, days))} />
        </View>
        <ChoiceChips<View_>
          label="Show a day or a week"
          hideLabel
          value={view}
          onChange={setView}
          options={[
            { value: 'day', label: 'Day' },
            { value: 'week', label: 'Week' },
          ]}
        />
      </View>

      {brief || !briefError ? (
        <BriefCard
          title={isToday ? 'MORNING BRIEF' : view === 'day' ? 'DAY BRIEF' : 'WEEK BRIEF'}
          view={view}
          brief={brief}
          enabled={me?.briefEnabled ?? true}
          briefTime={me?.briefTime ?? '06:00'}
          full={PLANS[plan].tier !== 'free'}
        />
      ) : null}

      {members.length > 1 ? (
        <MemberChips label="Whose plans" members={members} selected={person} mode="single" everyone oneRow onChange={setPerson} />
      ) : null}

      {familyError && !timeline.error ? <ErrorText variant="body">{errorText(familyError)}</ErrorText> : null}

      {timeline.error ? (
        <ErrorText variant="body">{errorText(timeline.error)}</ErrorText>
      ) : timeline.isLoading || tasks.isLoading || routines.isLoading ? (
        <AppText muted>Loading…</AppText>
      ) : (
        grouped.map((day) => (
          <Card key={day.date.getTime()}>
            {view === 'week' ? <CardTitle>{formatDayLabel(day.date)}</CardTitle> : null}
            <TimelineList
              items={day.items}
              day={day.date}
              memberName={(id) => names.get(id)}
              onOpenEvent={openEvent}
              onOpenActivity={(id) => router.push({ pathname: '/activity/[id]', params: { id } })}
              onOpenWorkout={(id) => router.push({ pathname: '/workout/[id]', params: { id } })}
              onOpenTask={(id) => router.push({ pathname: '/task/[id]', params: { id } })}
              onOpenRoutine={can(me, 'routines', 'edit') ? (id) => router.push({ pathname: '/routine/[id]', params: { id } }) : undefined}
              onOpenTimeOff={me ? { memberId: me.id, open: (id) => router.push({ pathname: '/time-off/[id]', params: { id } }) } : undefined}
              // One day already has the button under it.
              onAddEvent={
                view === 'week' && day.date >= today && can(me, 'calendar', 'edit')
                  ? () => router.push({ pathname: '/event/new', params: { date: toDateText(day.date) } })
                  : undefined
              }
              emptyText={isToday ? 'Nothing planned today.' : 'Nothing planned.'}
            />
          </Card>
        ))
      )}

      {can(me, 'calendar', 'edit') ? (
        <Button
          label="Add to the calendar"
          onPress={() => router.push({ pathname: '/event/new', params: { date: toDateText(view === 'day' ? anchor : from) } })}
        />
      ) : null}
    </Screen>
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
