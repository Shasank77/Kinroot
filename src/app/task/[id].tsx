import { useLocalSearchParams } from 'expo-router';

import { TaskForm } from '@/components/family/TaskForm';
import { ReminderCard } from '@/components/reminders/ReminderPicker';
import { MissingItem } from '@/components/MissingItem';
import { AppText, Button, Card, CardTitle, ErrorText, Screen } from '@/components/ui';
import { errorText, useDeleteTask, useMembers, useMyHousehold, useSaveTask, useTasks } from '@/data/hooks';
import { useReminders } from '@/data/reminders';
import { changedParts } from '@/domain/editing';
import { findReminder } from '@/domain/reminders';
import { canEditTask, canEditTasks, canMakePrivate, describeDue, draftToTask, TASK_PARTS, taskToDraft, type FamilyTask } from '@/domain/tasks';
import { finishForm } from '@/lib/leaveForm';
import { saveEdit } from '@/lib/saveEdit';
import { deleteWithUndo } from '@/lib/undo';
import { useTheme } from '@/theme';

export default function EditTaskScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers();
  const tasks = useTasks();
  const save = useSaveTask();
  const remove = useDeleteTask();
  const restore = useSaveTask();
  const reminders = useReminders().data ?? [];
  const task = tasks.data?.find((t) => t.id === id);

  if (!me || !members.data || !task) {
    return <MissingItem needs={[members, tasks]} gone="This task no longer exists." />;
  }

  if (!canEditTask(task, me)) {
    return (
      <Screen>
        <Card>
          <CardTitle>{task.title}</CardTitle>
          <AppText muted>{task.doneAt ? 'Done' : describeDue(task, new Date())}</AppText>
          {task.notes ? <AppText>{task.notes}</AppText> : null}
          <AppText variant="caption" muted>
            Only people who manage tasks can change this one.
          </AppText>
        </Card>
        {task.dueTime && !task.doneAt ? (
          <ReminderCard
            target={{ taskId: task.id }}
            plan={{ reminder: task.reminder, repeats: false, mine: (meId) => task.memberIds.includes(meId) }}
          />
        ) : null}
      </Screen>
    );
  }

  // Leaves out anyone who has left the household since.
  const toDraft = (t: FamilyTask) => taskToDraft({ ...t, memberIds: t.memberIds.filter((m) => members.data.some((x) => x.id === m)) }, new Date());
  return (
    <Screen>
      <TaskForm
        initial={toDraft(task)}
        version={task.updatedAt}
        target={task.doneAt ? undefined : { taskId: task.id }}
        savedReminder={task.reminder}
        members={members.data}
        canAssign={canEditTasks(me)}
        privateFor={canMakePrivate(task, me) ? me.id : undefined}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft, reminder, source) =>
          saveEdit(
            save,
            {
              id: task.id,
              input: { ...draftToTask(draft, new Date()), reminder: reminder.shared },
              myReminder: reminder.mine,
              from: { version: source.version, changes: (latest) => changedParts(source.values, toDraft(latest), TASK_PARTS) },
            },
            () => finishForm(`${draft.title.trim()} saved`),
          )
        }
      />
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? <ErrorText>{errorText(remove.error)}</ErrorText> : null}
        <Button
          label="Delete task"
          variant="danger"
          loading={remove.isPending}
          onPress={() =>
            deleteWithUndo({
              name: task.title,
              remove,
              id: task.id,
              // A finished one would come back as still to do.
              restore: task.doneAt ? undefined : () => restore.mutateAsync({ input: task, myReminder: findReminder(reminders, { taskId: task.id }) }),
            })
          }
        />
      </Card>
    </Screen>
  );
}
