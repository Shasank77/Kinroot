import { Stack, useLocalSearchParams } from 'expo-router';

import { RoutineForm } from '@/components/family/RoutineForm';
import { NoAccess } from '@/components/NoAccess';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { errorText, useDeleteRoutine, useMembers, useMyHousehold, useRoutines, useSaveRoutine } from '@/data/hooks';
import { can } from '@/domain/access';
import { changedParts } from '@/domain/editing';
import { ROUTINE_PARTS, routineToDraft, toRoutineInput } from '@/domain/family';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { saveEdit } from '@/lib/saveEdit';
import { useTheme } from '@/theme';

export default function EditRoutineScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const routines = useRoutines();
  const save = useSaveRoutine();
  const remove = useDeleteRoutine();
  const routine = routines.data?.find((r) => r.id === id);

  if (!routine) {
    return (
      <Screen>
        <AppText muted>{routines.isLoading ? 'Loading…' : 'This routine no longer exists.'}</AppText>
      </Screen>
    );
  }

  if (!can(me, 'routines', 'edit')) return <NoAccess title={routine.name} text="You can see this routine on the Family page, but not change it." />;

  return (
    <Screen>
      <Stack.Screen options={{ title: routine.name }} />
      <RoutineForm
        initial={routineToDraft(routine)}
        version={routine.updatedAt}
        members={members}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft, source) =>
          saveEdit(
            save,
            {
              id: routine.id,
              input: toRoutineInput(draft.memberId, draft.name, draft.days, draft.items),
              from: { version: source.version, changes: (latest) => changedParts(source.values, routineToDraft(latest), ROUTINE_PARTS) },
            },
            () => finishForm(`${draft.name.trim()} saved`),
          )
        }
      />
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? <ErrorText>{errorText(remove.error)}</ErrorText> : null}
        <Button
          label="Delete routine"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm(`Delete ${routine.name}?`, 'Its steps and ticks are removed too.', 'Delete')) {
              remove.mutate(routine.id, { onSuccess: () => finishForm(`${routine.name} deleted`) });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
