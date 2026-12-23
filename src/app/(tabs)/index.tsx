import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { TimelineList } from '@/components/calendar/TimelineList';
import { AppText, Button, Card, ChoiceChips, MemberChips, Screen } from '@/components/ui';
import { errorText, useMembers, useMyHousehold, useTimeline } from '@/data/hooks';
import { toDateText } from '@/domain/eventInput';
import { addDays, startOfDay } from '@/domain/recurrence';
import { formatTime } from '@/domain/time';
import { filterByMember, formatDayLabel, groupByDay } from '@/domain/timeline';
import { useTheme } from '@/theme';

type View_ = 'day' | 'week';

export default function TodayScreen() {
  const theme = useTheme();
  const [view, setView] = useState<View_>('day');
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [person, setPerson] = useState<string[]>([]);
  const me = useMyHousehold().data?.me;
  const memberQuery = useMembers();
  const members = useMemo(() => memberQuery.data ?? [], [memberQuery.data]);

  const days = view === 'day' ? 1 : 7;
  const from = view === 'day' ? anchor : addDays(anchor, -((anchor.getDay() + 6) % 7)); // weeks start on Monday
  const to = addDays(from, days);
  const timeline = useTimeline(from, to);
  const names = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const items = filterByMember(timeline.items ?? [], person[0] ?? null);
  const grouped = groupByDay(items, from, days);

  const isToday = view === 'day' && anchor.getTime() === startOfDay(new Date()).getTime();
  const title = view === 'day' ? formatDayLabel(anchor) : `Week of ${formatDayLabel(from)}`;
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });

  return (
    <Screen title="Today" subtitle="Your morning brief and the household's day">
      <Card style={{ backgroundColor: theme.colours.primary, borderColor: theme.colours.primary }}>
        <AppText variant="caption" colour={theme.colours.primaryText}>
          MORNING BRIEF
        </AppText>
        <AppText colour={theme.colours.primaryText}>
          Your brief will show here each morning at {formatTime(me?.briefTime ?? '06:00')}.
        </AppText>
      </Card>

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
        <NavButton label="Back" onPress={() => setAnchor(addDays(anchor, -days))} />
        <Pressable accessibilityRole="button" accessibilityHint="Go to today" onPress={() => setAnchor(startOfDay(new Date()))}>
          <AppText variant="subtitle">{title}</AppText>
        </Pressable>
        <NavButton label="Next" onPress={() => setAnchor(addDays(anchor, days))} />
      </View>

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
              emptyText={isToday ? 'Nothing planned today.' : 'Nothing planned.'}
            />
          </Card>
        ))
      )}

      {me?.kind === 'adult' ? (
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
