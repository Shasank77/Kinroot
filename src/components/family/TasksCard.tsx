import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, AvatarStack, Button, Card, CheckBox } from '@/components/ui';
import { errorText, useMembers, useMyHousehold, useTasks, useToggleTask } from '@/data/hooks';
import type { Member } from '@/data/types';
import { canEditTask, canEditTasks, canTickTask, describeDue, isOverdue, joinNames, sortTasks, type FamilyTask } from '@/domain/tasks';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** The household's tasks, with who each one is for. */
export function TasksCard() {
  const theme = useTheme();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const tasks = useTasks();
  const toggle = useToggleTask();
  const now = useNow();
  const problem = toggle.error ?? tasks.error;

  return (
    <Card>
      <AppText variant="subtitle">Tasks</AppText>
      {tasks.isLoading ? <AppText muted>Loading…</AppText> : null}
      {problem ? <AppText colour={theme.colours.danger}>{errorText(problem)}</AppText> : null}
      {tasks.data?.length === 0 ? (
        <AppText muted>
          {canEditTasks(me) ? 'Give a job to one or more people. They’re notified, and it shows in their brief.' : 'No tasks right now.'}
        </AppText>
      ) : null}
      {sortTasks(tasks.data ?? []).map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          people={members.filter((m) => task.memberIds.includes(m.id))}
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
  people: Member[];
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
        <AppText muted={done} style={done ? { textDecorationLine: 'line-through' } : undefined}>
          {task.title}
        </AppText>
        <AppText variant="caption" colour={isOverdue(task, now) ? theme.colours.danger : theme.colours.textMuted}>
          {[done ? 'Done' : describeDue(task, now), names].filter(Boolean).join(' · ')}
        </AppText>
        {task.notes && !done ? (
          <AppText variant="caption" muted>
            {task.notes}
          </AppText>
        ) : null}
      </View>
      <AvatarStack members={people} />
    </>
  );
  const row = { flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
      <Pressable
        disabled={!canTick}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done, disabled: !canTick }}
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
