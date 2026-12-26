import { router } from 'expo-router';

import { Tile, Tiles, waitingTile } from '@/components/ui';
import { useMyHousehold, useRoutineChecks, useRoutines, useShoppingList, useTasks, useUpcoming } from '@/data/hooks';
import { can } from '@/domain/access';
import { progressFor, routinesForDay } from '@/domain/family';
import { countOverdue, tasksToday } from '@/domain/tasks';
import { countdown } from '@/domain/upcoming';
import { useShowSection, type SectionRef } from '@/lib/revealError';
import { useNow, useToday } from '@/lib/useNow';

interface FamilyTilesProps {
  /** Where each list is on the page. */
  tasks: SectionRef;
  routines: SectionRef;
  soon: SectionRef;
}

/** Tasks, shopping, routines and birthdays at a glance. Each one opens its list. */
export function FamilyTiles({ tasks, routines, soon }: FamilyTilesProps) {
  const me = useMyHousehold().data?.me;
  const show = useShowSection();
  return (
    <Tiles>
      <TasksTile onPress={() => show(tasks)} />
      {can(me, 'shopping', 'view') ? <ShoppingTile /> : null}
      {can(me, 'routines', 'own') ? <RoutinesTile onPress={() => show(routines)} /> : null}
      <BirthdaysTile onPress={() => show(soon)} />
    </Tiles>
  );
}

interface TileLink {
  /** Opens the list behind the figure. */
  onPress?: () => void;
}

/** Tasks still to do, with a ring for today's. For one person, or everyone when `meId` is left out. */
export function TasksTile({ meId, onPress }: TileLink & { meId?: string }) {
  const tasks = useTasks();
  const now = useNow();
  if (!tasks.data) return <Tile colour="blue" icon="task" {...waitingTile(tasks)} label="Tasks" onPress={onPress} />;
  const today = tasksToday(tasks.data, now, meId);
  const mine = tasks.data.filter((t) => !t.doneAt && (!meId || t.memberIds.includes(meId)));
  // Someone's own are today's. The family's are all there are.
  const left = meId ? today.total - today.done : mine.length;
  const late = countOverdue(mine, now);
  const detail = [late ? `${late} late` : null, today.total ? `${today.done} of ${today.total} done today` : null].filter(Boolean).join(' · ');
  const noun = left === 1 ? 'Task' : 'Tasks';
  return (
    <Tile
      colour="blue"
      icon="task"
      figure={`${left}`}
      label={meId ? `${noun} for you today` : `${noun} to do`}
      detail={detail || (left ? undefined : 'Nothing to do')}
      ring={today}
      onPress={onPress}
    />
  );
}

export function ShoppingTile() {
  const shopping = useShoppingList();
  const open = () => router.push('/shopping');
  if (!shopping.data) return <Tile colour="amber" icon="shopping" {...waitingTile(shopping)} label="Shopping list" onPress={open} />;
  const toBuy = shopping.data.filter((i) => !i.checkedAt);
  return <Tile colour="amber" icon="shopping" figure={`${toBuy.length}`} label={toBuy.length === 1 ? 'Thing to buy' : 'Things to buy'} detail={toBuy.slice(0, 2).map((i) => i.name).join(', ') || undefined} onPress={open} />;
}

/** Today's routines, with a ring for their steps. */
export function RoutinesTile({ onPress }: TileLink) {
  const today = useToday();
  const routines = useRoutines();
  const checks = useRoutineChecks(today);
  if (!routines.data) return <Tile colour="mint" icon="routine" {...waitingTile(routines)} label="Routines today" onPress={onPress} />;
  const todays = routinesForDay(routines.data, today);
  const steps = todays.map((r) => progressFor(r, checks.data ?? [], today)).reduce((sum, p) => ({ done: sum.done + p.done, total: sum.total + p.total }), { done: 0, total: 0 });
  return (
    <Tile
      colour="mint"
      icon="routine"
      figure={`${todays.length}`}
      label={todays.length === 1 ? 'Routine today' : 'Routines today'}
      detail={steps.total ? `${steps.done} of ${steps.total} steps done` : undefined}
      ring={checks.data ? steps : undefined}
      onPress={onPress}
    />
  );
}

/** The next birthday or yearly event. */
export function BirthdaysTile({ onPress }: TileLink) {
  const upcoming = useUpcoming();
  if (!upcoming.data) return <Tile colour="violet" icon="birthday" {...waitingTile(upcoming)} label="Birthdays" onPress={onPress} />;
  const [next, ...more] = upcoming.data;
  if (!next) return <Tile colour="violet" icon="birthday" figure="None" label="Birthdays" detail="In the next 30 days" onPress={onPress} />;
  return (
    <Tile
      colour="violet"
      icon="birthday"
      figure={countdown(next.daysAway)}
      label={next.title}
      detail={more.length ? `and ${more.length} more in 30 days` : undefined}
      onPress={onPress}
    />
  );
}
