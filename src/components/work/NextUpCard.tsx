import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Card, CardTitle, ErrorText, LoadingRows } from '@/components/ui';
import { errorText, useAllJobs, useMyHousehold, useTimeline, useWorkEntries } from '@/data/hooks';
import { toDateText } from '@/domain/eventInput';
import { formatTimeLeft, formatWhen, nextUp, type NextUpItem } from '@/domain/nextUp';
import { addDays, startOfDay } from '@/domain/recurrence';
import { formatClock } from '@/domain/timeline';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** How far ahead to look for the next shift or activity. */
const DAYS_AHEAD = 14;

/** Counts down to the person's next shift or activity. */
export function NextUpCard() {
  const now = useNow();
  const from = startOfDay(now);
  const to = addDays(from, DAYS_AHEAD);
  const me = useMyHousehold().data?.me;
  const jobs = useAllJobs();
  const work = useWorkEntries(from, to);
  const timeline = useTimeline(from, to);
  const error = work.error ?? jobs.error ?? timeline.error;

  if (!me || !jobs.data || !work.data || !timeline.items) {
    return (
      <Card>
        <CardTitle>Next up</CardTitle>
        {error ? <ErrorText variant="body">{errorText(error)}</ErrorText> : <LoadingRows rows={2} />}
      </Card>
    );
  }

  const { current, next, nextWork } = nextUp(now, { meId: me.id, work: work.data, jobs: jobs.data, items: timeline.items });

  return (
    <Card>
      {current?.end ? <CurrentItem item={current} end={current.end} now={now} /> : null}
      {next && current ? (
        <AppText variant="caption" muted>
          Your next {next.noun} is in {formatTimeLeft(next.start, now)}: {next.title}, {formatWhen(next, now)}
        </AppText>
      ) : next ? (
        <NextItem item={next} now={now} />
      ) : current ? null : (
        <>
          <CardTitle>Next up</CardTitle>
          <AppText muted>No shifts or activities in the next {DAYS_AHEAD} days.</AppText>
        </>
      )}
      {nextWork && !current ? (
        <AppText variant="caption" muted>
          Your next {nextWork.noun} is in {formatTimeLeft(nextWork.start, now)}: {nextWork.title}, {formatWhen(nextWork, now)}
        </AppText>
      ) : null}
    </Card>
  );
}

/** The shift that is on, with the time left first. */
function CurrentItem({ item, end, now }: { item: NextUpItem; end: Date; now: Date }) {
  const theme = useTheme();
  const open = openItem(item);
  const left = formatTimeLeft(end, now);
  return (
    <Pressable
      accessibilityRole={open ? 'button' : undefined}
      accessibilityLabel={`On now: ${item.title}, ${left} left, until ${formatClock(end)}`}
      disabled={!open}
      onPress={open}
      style={{ gap: theme.spacing.xs }}>
      <CardTitle>On now</CardTitle>
      <AppText variant="display" colour={theme.colours.primary}>
        {left} left
      </AppText>
      <View style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center' }}>
        <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: item.colour }} />
        <View style={{ flex: 1 }}>
          <AppText>{item.title}</AppText>
          <AppText variant="caption" muted>
            Until {formatClock(end)}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

function NextItem({ item, now }: { item: NextUpItem; now: Date }) {
  const theme = useTheme();
  const open = openItem(item);
  const left = formatTimeLeft(item.start, now);
  const when = formatWhen(item, now);
  return (
    <Pressable
      accessibilityRole={open ? 'button' : undefined}
      accessibilityLabel={`Your next ${item.noun} is in ${left}. ${item.title}, ${when}`}
      disabled={!open}
      onPress={open}
      style={{ gap: theme.spacing.xs }}>
      <CardTitle>Your next {item.noun} is in</CardTitle>
      <AppText variant="display" colour={theme.colours.primary}>
        {left}
      </AppText>
      <View style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center' }}>
        <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: item.colour }} />
        <View style={{ flex: 1 }}>
          <AppText>{item.title}</AppText>
          <AppText variant="caption" muted>
            {when}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

function openItem({ workId, eventId, activityId, start }: NextUpItem): (() => void) | undefined {
  if (workId) return () => router.push({ pathname: '/work/[id]', params: { id: workId, date: toDateText(start) } });
  if (eventId) return () => router.push({ pathname: '/event/[id]', params: { id: eventId } });
  if (activityId) return () => router.push({ pathname: '/activity/[id]', params: { id: activityId } });
  return undefined;
}
