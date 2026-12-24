import { useLocalSearchParams } from 'expo-router';

import { TaskForm } from '@/components/family/TaskForm';
import { ReminderCard } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { errorText, useDeleteTask, useMembers, useMyHousehold, useSaveTask, useTasks } from '@/data/hooks';
import { canEditTask, canEditTasks, describeDue, draftToTask, taskToDraft } from '@/domain/tasks';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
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

  if (!me || !members || !task) {
    const waiting = !me || !members || tasks.isLoading;
    return (
      <Screen>
        <AppText muted>{waiting ? 'Loading…' : 'This task no longer exists.'}</AppText>
      </Screen>
    );
  }

  const myReminder =
    task.dueTime && !task.doneAt ? (
      <ReminderCard
        target={{ taskId: task.id }}
        plan={{ reminder: task.reminder, repeats: false, mine: (meId) => task.memberIds.includes(meId) }}
      />
    ) : null;

  if (!canEditTask(task, me)) {
    return (
      <Screen>
        <Card>
          <AppText variant="subtitle">{task.title}</AppText>
          <AppText muted>{task.doneAt ? 'Done' : describeDue(task, new Date())}</AppText>
          {task.notes ? <AppText>{task.notes}</AppText> : null}
          <AppText variant="caption" muted>
            Only people who manage tasks can change this one.
          </AppText>
        </Card>
        {myReminder}
      </Screen>
    );
  }

  // Leaves out anyone who has left the household since.
  const draft = taskToDraft({ ...task, memberIds: task.memberIds.filter((m) => members.some((x) => x.id === m)) }, new Date());
  return (
    <Screen>
      <TaskForm
        initial={draft}
        savedReminder={task.reminder}
        members={members}
        canAssign={canEditTasks(me)}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(next, reminder) =>
          save.mutate(
            { id: task.id, input: { ...draftToTask(next, new Date()), reminder: reminder.shared } },
            { onSuccess: () => finishForm(`${draft.title.trim()} saved`) },
          )
        }
      />
      {myReminder}
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? <ErrorText>{errorText(remove.error)}</ErrorText> : null}
        <Button
          label="Delete task"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm(`Delete ${task.title}?`, 'It goes from everyone’s list and brief.', 'Delete')) {
              remove.mutate(task.id, { onSuccess: () => finishForm(`${task.title} deleted`) });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
