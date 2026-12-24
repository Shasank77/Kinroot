import { TaskForm } from '@/components/family/TaskForm';
import { AppText, Screen } from '@/components/ui';
import { errorText, useMembers, useMyHousehold, useSaveTask } from '@/data/hooks';
import { canEditTasks, draftToTask, newTaskDraft, taskNotice } from '@/domain/tasks';
import { finishForm } from '@/lib/leaveForm';

export default function NewTaskScreen() {
  const me = useMyHousehold().data?.me;
  const members = useMembers().data;
  const save = useSaveTask();
  if (!me || !members) {
    return (
      <Screen>
        <AppText muted>Loading…</AppText>
      </Screen>
    );
  }
  const canAssign = canEditTasks(me);
  return (
    <Screen>
      <TaskForm
        isNew
        initial={newTaskDraft(canAssign ? [] : [me.id])}
        members={members}
        canAssign={canAssign}
        submitLabel={canAssign ? 'Assign task' : 'Add task'}
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft, reminder) =>
          save.mutate(
            { input: { ...draftToTask(draft, new Date()), reminder: reminder.shared }, myReminder: reminder.mine },
            { onSuccess: () => finishForm(taskNotice(draft, members, me.id)) },
          )
        }
      />
    </Screen>
  );
}
