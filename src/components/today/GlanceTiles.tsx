import { router } from 'expo-router';

import { ShoppingTile, TasksTile } from '@/components/family/FamilyTiles';
import { Tiles } from '@/components/ui';
import { HoursTile, NextShiftTile } from '@/components/work/WorkTiles';
import { useJobs, useMyHousehold, useTasks } from '@/data/hooks';
import { can, isPrimaryHolder, visibleTabs } from '@/domain/access';
import { tasksToday } from '@/domain/tasks';
import { useNow } from '@/lib/useNow';

/** Coloured tiles under the date: hours, the next shift and today's tasks for people who log work, tasks and shopping for the rest. */
export function GlanceTiles() {
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const jobs = useJobs();
  const tasks = useTasks().data;
  const now = useNow();
  if (!me) return null;
  const tabs = visibleTabs(me, isPrimaryHolder(mine?.household, me));
  const works = me.kind === 'adult' && tabs.has('work') && jobs.data?.length !== 0;
  // Without the Family tab, their tasks are further down this page.
  const tasksTile = <TasksTile key="tasks" meId={me.id} onPress={tabs.has('family') ? () => router.push('/family') : undefined} />;
  if (works) {
    return (
      <Tiles>
        <HoursTile onPress={() => router.push('/work')} />
        <NextShiftTile meId={me.id} />
        {tasksToday(tasks ?? [], now, me.id).total > 0 ? tasksTile : null}
      </Tiles>
    );
  }
  return (
    <Tiles>
      {tasksTile}
      {can(me, 'shopping', 'view') ? <ShoppingTile /> : null}
    </Tiles>
  );
}
