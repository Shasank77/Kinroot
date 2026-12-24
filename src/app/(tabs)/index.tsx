import { router } from 'expo-router';
import { can, isPrimaryHolder, visibleTabs } from '@/domain/access';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BriefCard } from '@/components/brief/BriefCard';
import { TasksCard } from '@/components/family/TasksCard';
import { NoticesCard } from '@/components/notices/NoticesCard';
import { TimelineList } from '@/components/calendar/TimelineList';
import { AppText, Button, Card, ChoiceChips, MemberChips, Screen } from '@/components/ui';
import { useBrief } from '@/data/brief';
import { errorText, useMembers, useMyHousehold, useMyPlan, useTimeline } from '@/data/hooks';
import { toDateText } from '@/domain/eventInput';
import { addDays } from '@/domain/recurrence';
import { PLANS } from '@/domain/plans';
import { filterByMember, formatDayLabel, groupByDay } from '@/domain/timeline';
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
  const brief = useBrief(view, from);
  const timeline = useTimeline(from, to);
  const names = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const items = filterByMember(timeline.items ?? [], person[0] ?? null);
  const grouped = groupByDay(items, from, days);

  const isToday = view === 'day' && anchor.getTime() === today.getTime();
  const title = view === 'day' ? formatDayLabel(anchor) : `Week of ${formatDayLabel(from)}`;
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });

  return (
    <Screen title="Today" subtitle="Your brief and plans, by day or week">
      <NoticesCard />
      {familyHidden ? <TasksCard /> : null}
      <ChoiceChips<View_>
        label="Show"
        value={view}
        onChange={setView}
        options={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
        ]}
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <NavButton label="Back" onPress={() => goTo(addDays(anchor, -days))} />
        <Pressable accessibilityRole="button" accessibilityHint="Go to today" onPress={() => setPicked(null)}>
          <AppText variant="subtitle">{title}</AppText>
        </Pressable>
        <NavButton label="Next" onPress={() => goTo(addDays(anchor, days))} />
      </View>

      {brief || !timeline.error ? (
        <BriefCard
          title={isToday ? 'MORNING BRIEF' : view === 'day' ? 'DAY BRIEF' : 'WEEK BRIEF'}
          brief={brief}
          enabled={me?.briefEnabled ?? true}
          briefTime={me?.briefTime ?? '06:00'}
          full={PLANS[plan].tier !== 'free'}
        />
      ) : null}

      {members.length > 1 ? (
        <MemberChips label="Whose plans" members={members} selected={person} mode="single" onChange={setPerson} />
      ) : null}

      {timeline.error ? (
        <AppText colour={theme.colours.danger}>{errorText(timeline.error)}</AppText>
      ) : timeline.isLoading ? (
        <AppText muted>Loading…</AppText>
      ) : (
        grouped.map((day) => (
          <Card key={day.date.getTime()}>
            {view === 'week' ? <AppText variant="subtitle">{formatDayLabel(day.date)}</AppText> : null}
            <TimelineList
              items={day.items}
              memberName={(id) => names.get(id)}
              onOpenEvent={openEvent}
              onOpenActivity={(id) => router.push({ pathname: '/activity/[id]', params: { id } })}
              onOpenWorkout={(id) => router.push({ pathname: '/workout/[id]', params: { id } })}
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

function NavButton({ label, onPress }: { label: 'Back' | 'Next'; onPress(): void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === 'Back' ? 'Earlier' : 'Later'}
      onPress={onPress}
      style={{ minHeight: 44, minWidth: 64, justifyContent: 'center', alignItems: label === 'Back' ? 'flex-start' : 'flex-end' }}>
      <AppText colour={theme.colours.primary}>{label === 'Back' ? '‹ Earlier' : 'Later ›'}</AppText>
    </Pressable>
  );
}
