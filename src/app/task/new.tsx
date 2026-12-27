import { useLocalSearchParams } from 'expo-router';

import { TaskForm } from '@/components/family/TaskForm';
import { LoadingScreen, Screen } from '@/components/ui';
import { errorText, useMembers, useMyHousehold, useSaveTask } from '@/data/hooks';
import { assignableMembers, canEditTasks, draftToTask, newTaskDraft, taskNotice } from '@/domain/tasks';
import { finishForm } from '@/lib/leaveForm';

export default function NewTaskScreen() {
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data;
  const save = useSaveTask();
  if (!me || !members) {
    return <LoadingScreen />;
  }
  const canAssign = canEditTasks(me);
  // Whose plans were on screen.
  const forThem = assignableMembers(members).filter((m) => m.id === memberId).map((m) => m.id);
  return (
    <Screen>
      <TaskForm
        isNew
        initial={newTaskDraft(canAssign ? forThem : [me.id])}
        members={members}
        canAssign={canAssign}
        privateFor={me.id}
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
