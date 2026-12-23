import { router, useLocalSearchParams } from 'expo-router';

import { TaskForm } from '@/components/family/TaskForm';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { errorText, useDeleteTask, useMembers, useMyHousehold, useSaveTask, useTasks } from '@/data/hooks';
import { canEditTask, canEditTasks, draftToTask, taskToDraft } from '@/domain/tasks';
import { confirm } from '@/lib/confirm';
import { useTheme } from '@/theme';

export default function EditTaskScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data;
  const tasks = useTasks();
  const save = useSaveTask();
  const remove = useDeleteTask();
  const task = tasks.data?.find((t) => t.id === id);

  if (!me || !members || !task || !canEditTask(task, me)) {
    const waiting = !me || !members || tasks.isLoading;
    return (
      <Screen>
        <AppText muted>{waiting ? 'Loading…' : task ? 'Only people who manage tasks can change this one.' : 'This task no longer exists.'}</AppText>
      </Screen>
    );
  }

  // Leaves out anyone who has left the household since.
  const draft = taskToDraft({ ...task, memberIds: task.memberIds.filter((m) => members.some((x) => x.id === m)) }, new Date());
  return (
    <Screen>
      <TaskForm
        initial={draft}
        members={members}
        canAssign={canEditTasks(me)}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(next) => save.mutate({ id: task.id, input: draftToTask(next, new Date()) }, { onSuccess: () => router.back() })}
      />
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? <AppText variant="caption" colour={theme.colours.danger}>{errorText(remove.error)}</AppText> : null}
        <Button
          label="Delete task"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm(`Delete ${task.title}?`, 'It goes from everyone’s list and brief.', 'Delete')) {
              remove.mutate(task.id, { onSuccess: () => router.back() });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
