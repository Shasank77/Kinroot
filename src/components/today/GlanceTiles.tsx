import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useAllJobs, useJobs, useMyHousehold, useShoppingList, useTasks, useWorkEntries } from '@/data/hooks';
import { can, isPrimaryHolder, visibleTabs } from '@/domain/access';
import { toDateText } from '@/domain/eventInput';
import { nextUp } from '@/domain/nextUp';
import { addDays, startOfDay } from '@/domain/recurrence';
import { tasksForBrief } from '@/domain/tasks';
import { formatClock, formatDayInSentence } from '@/domain/timeline';
import { formatHours, splitHours } from '@/domain/work';
import { useNow } from '@/lib/useNow';
import { useTheme, type ThemeColours } from '@/theme';

/** How far ahead to look for the next shift, as Work does. */
const DAYS_AHEAD = 14;

/** Two coloured tiles under the date: hours and the next shift for people who log work, tasks and shopping for the rest. */
export function GlanceTiles() {
  const theme = useTheme();
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const jobs = useJobs();
  if (!me) return null;
  const works = me.kind === 'adult' && visibleTabs(me, isPrimaryHolder(mine?.household, me)).has('work') && jobs.data?.length !== 0;
  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
      {works ? (
        <>
          <HoursTile />
          <NextShiftTile meId={me.id} />
        </>
      ) : (
        <>
          <TasksTile meId={me.id} />
          {can(me, 'shopping', 'view') ? <ShoppingTile /> : null}
        </>
      )}
    </View>
  );
}

function HoursTile() {
  const now = useNow();
  const today = startOfDay(now);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const work = useWorkEntries(monday, addDays(monday, 7));
  const open = () => router.push('/work');
  if (!work.data) return <Tile colour="blue" {...waiting(work)} label="Hours this week" onPress={open} />;
  const { soFar, planned } = splitHours(work.data, monday, addDays(monday, 7), now);
  const detail = planned > 0 ? `${formatHours(planned)} still planned` : soFar > 0 ? 'Nothing more planned' : 'No work this week';
  return <Tile colour="blue" figure={formatHours(soFar)} label="Worked this week" detail={detail} part={soFar + planned > 0 ? soFar / (soFar + planned) : undefined} onPress={open} />;
}

function NextShiftTile({ meId }: { meId: string }) {
  const now = useNow();
  const from = startOfDay(now);
  const work = useWorkEntries(from, addDays(from, DAYS_AHEAD));
  const jobs = useAllJobs();
  if (!work.data || !jobs.data) return <Tile colour="violet" {...waiting(work.data ? jobs : work)} label="Next shift" onPress={() => router.push('/work')} />;
  const { current, next } = nextUp(now, { meId, work: work.data, jobs: jobs.data, items: [] });
  const item = current ?? next;
  if (!item) return <Tile colour="violet" figure="None" label="Next shift" detail={`In the next ${DAYS_AHEAD} days`} onPress={() => router.push('/work')} />;
  const { noun, title, start, end } = item;
  return (
    <Tile
      colour="violet"
      figure={formatClock(current && end ? end : start)}
      label={current ? `Your ${noun} ends` : `Next ${noun}, ${formatDayInSentence(start, now)}`}
      detail={title}
      onPress={() => router.push({ pathname: '/work/[id]', params: { id: item.workId!, date: toDateText(start) } })}
    />
  );
}

function TasksTile({ meId }: { meId: string }) {
  const tasks = useTasks();
  const today = startOfDay(useNow());
  const open = () => router.push('/family');
  if (!tasks.data) return <Tile colour="blue" {...waiting(tasks)} label="Tasks for you" onPress={open} />;
  const mine = tasksForBrief(tasks.data, meId, today, true);
  const late = mine.filter((t) => t.late).length;
  return <Tile colour="blue" figure={`${mine.length}`} label={mine.length === 1 ? 'Task for you today' : 'Tasks for you today'} detail={late ? `${late} late` : undefined} onPress={open} />;
}

function ShoppingTile() {
  const shopping = useShoppingList();
  const open = () => router.push('/shopping');
  if (!shopping.data) return <Tile colour="amber" {...waiting(shopping)} label="Shopping list" onPress={open} />;
  const toBuy = shopping.data.filter((i) => !i.checkedAt);
  return <Tile colour="amber" figure={`${toBuy.length}`} label={toBuy.length === 1 ? 'Thing to buy' : 'Things to buy'} detail={toBuy.slice(0, 2).map((i) => i.name).join(', ') || undefined} onPress={open} />;
}

/** What a tile says until its figure is known. */
function waiting({ error, fetchStatus }: { error: unknown; fetchStatus: string }): { figure: string; detail: string } {
  return { figure: '–', detail: error ? 'Couldn’t be loaded' : fetchStatus === 'paused' ? 'Shows when you’re online' : 'Loading…' };
}

interface TileProps {
  colour: keyof ThemeColours['tiles'];
  figure: string;
  label: string;
  detail?: string;
  /** How much is done, from 0 to 1, as a bar. */
  part?: number;
  onPress(): void;
}

function Tile({ colour, figure, label, detail, part, onPress }: TileProps) {
  const theme = useTheme();
  const tile = theme.colours.tiles[colour];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, figure, detail].filter(Boolean).join(', ')}
      onPress={onPress}
      style={{ flex: 1, minWidth: 0, minHeight: 104, padding: theme.spacing.md, borderRadius: theme.radii.lg, backgroundColor: tile.fill }}>
      <AppText variant="greeting" colour={tile.text}>
        {figure}
      </AppText>
      <AppText variant="caption" colour={tile.text}>
        {label}
      </AppText>
      {detail ? (
        <AppText variant="caption" colour={tile.muted} numberOfLines={2}>
          {detail}
        </AppText>
      ) : null}
      {part === undefined ? null : (
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingTop: theme.spacing.sm }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.colours.surface, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(part * 100)}%`, height: 6, borderRadius: 3, backgroundColor: tile.mark }} />
          </View>
        </View>
      )}
    </Pressable>
  );
}
