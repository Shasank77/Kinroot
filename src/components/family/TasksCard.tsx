import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, AvatarStack, Button, Card, CardTitle, CheckBox, CrossOutText, ErrorText, LoadingRows, SymbolView } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { errorText, useMyHousehold, usePeople, useTasks, useToggleTask } from '@/data/hooks';
import type { PersonName } from '@/data/types';
import { canEditTask, canEditTasks, canTickTask, describeDue, isOverdue, joinNames, sortTasks, type FamilyTask } from '@/domain/tasks';
import { useJustTicked } from '@/lib/useJustTicked';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** The household's tasks, with who each one is for. */
export function TasksCard() {
  const me = useMyHousehold().data?.me;
  const everyone = usePeople() ?? [];
  const tasks = useTasks();
  const toggle = useToggleTask();
  const now = useNow();
  const problem = toggle.error ?? tasks.error;
  const all = tasks.data ?? [];
  const justTicked = useJustTicked(tasks.data?.filter((t) => t.doneAt).map((t) => t.id));
  // In the order from before a tick, until it has been drawn.
  const order = sortTasks(all.map((t) => (justTicked.has(t.id) ? { ...t, doneAt: null } : t)));
  const sorted = order.map((t) => all.find((task) => task.id === t.id)!);

  return (
    <Card>
      <CardTitle icon="task">Tasks</CardTitle>
      {tasks.isLoading ? <LoadingRows /> : null}
      {problem ? <ErrorText variant="body">{errorText(problem)}</ErrorText> : null}
      {tasks.data?.length === 0 ? (
        <AppText muted>
          {canEditTasks(me) ? 'Give a job to one or more people. They’re notified, and it shows in their brief.' : 'No tasks right now.'}
        </AppText>
      ) : null}
      {sorted.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          people={everyone.filter((m) => task.memberIds.includes(m.id))}
          now={now}
          canTick={canTickTask(task, me)}
          canOpen={canEditTask(task, me) || canTickTask(task, me)}
          onToggle={() => toggle.mutate({ id: task.id, done: !task.doneAt })}
        />
      ))}
      {me ? (
        <Button label={canEditTasks(me) ? 'Assign a new task' : 'Add a task for yourself'} onPress={() => router.push('/task/new')} />
      ) : null}
    </Card>
  );
}

interface TaskRowProps {
  task: FamilyTask;
  people: PersonName[];
  now: Date;
  canTick: boolean;
  /** People on a task open it for their own reminder, even when they can't change it. */
  canOpen: boolean;
  onToggle(): void;
}

function TaskRow({ task, people, now, canTick, canOpen, onToggle }: TaskRowProps) {
  const theme = useTheme();
  const done = !!task.doneAt;
  const names = joinNames(people.map((m) => m.name));
  const details = (
    <>
      <View style={{ flex: 1 }}>
        <CrossOutText done={done}>{task.title}</CrossOutText>
        <AppText variant="caption" colour={isOverdue(task, now) ? theme.colours.danger : theme.colours.textMuted}>
          {[done ? 'Done' : describeDue(task, now), task.isPrivate ? 'Only you see this' : names].filter(Boolean).join(' · ')}
        </AppText>
        {task.notes && !done ? (
          <AppText variant="caption" muted>
            {task.notes}
          </AppText>
        ) : null}
      </View>
      {task.isPrivate ? (
        <SymbolView name={{ ios: 'lock', android: 'lock', web: 'lock' }} tintColor={theme.colours.textMuted} size={16} />
      ) : null}
      <AvatarStack members={people} />
    </>
  );
  const row = { flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
      <Pressable
        disabled={!canTick}
        accessibilityRole="checkbox"
        aria-checked={done}
        accessibilityLabel={task.title}
        onPress={onToggle}
        style={{ minWidth: 44, minHeight: 48, justifyContent: 'center', opacity: canTick ? 1 : 0.5 }}>
        <CheckBox on={done} />
      </Pressable>
      {canOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens the task"
          onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
          style={row}>
          {details}
        </Pressable>
      ) : (
        <View style={row}>{details}</View>
      )}
    </View>
  );
}
