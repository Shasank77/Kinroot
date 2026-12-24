import { Stack, useLocalSearchParams } from 'expo-router';

import { RoutineForm } from '@/components/family/RoutineForm';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { errorText, useDeleteRoutine, useMembers, useRoutines, useSaveRoutine } from '@/data/hooks';
import { toRoutineInput } from '@/domain/family';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { useTheme } from '@/theme';

export default function EditRoutineScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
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

  return (
    <Screen>
      <Stack.Screen options={{ title: routine.name }} />
      <AppText variant="caption" muted>
        Saving restarts today&apos;s ticks for this routine.
      </AppText>
      <RoutineForm
        initial={{
          memberId: routine.memberId,
          name: routine.name,
          days: routine.daysOfWeek,
          items: routine.items.map((i) => ({ atTime: i.atTime ?? '', title: i.title, helperMemberId: i.helperMemberId })),
        }}
        members={members}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) =>
          save.mutate(
            { id: routine.id, input: toRoutineInput(draft.memberId, draft.name, draft.days, draft.items) },
            { onSuccess: () => finishForm(`${draft.name.trim()} saved`) },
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
