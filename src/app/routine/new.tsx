import { useLocalSearchParams } from 'expo-router';

import { NeedsAccess } from '@/components/NoAccess';
import { RoutineForm } from '@/components/family/RoutineForm';
import { Screen } from '@/components/ui';
import { errorText, useMembers, useSaveRoutine } from '@/data/hooks';
import { toRoutineInput } from '@/domain/family';
import { finishForm } from '@/lib/leaveForm';

export default function NewRoutineScreen() {
  return (
    <NeedsAccess area="routines" to="add routines">
      <NewRoutineForm />
    </NeedsAccess>
  );
}

function NewRoutineForm() {
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  const members = useMembers().data ?? [];
  const save = useSaveRoutine();
  return (
    <Screen>
      <RoutineForm
        initial={{
          memberId: memberId ?? '',
          name: '',
          days: [1, 2, 3, 4, 5],
          items: [{ atTime: '', title: '', helperMemberId: null }],
        }}
        members={members}
        submitLabel="Add routine"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) =>
          save.mutate({ input: toRoutineInput(draft.memberId, draft.name, draft.days, draft.items) }, { onSuccess: () => finishForm(`${draft.name.trim()} added`) })
        }
      />
    </Screen>
  );
}
