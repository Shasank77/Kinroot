import { NeedsAccess } from '@/components/NoAccess';
import { MemberForm } from '@/components/members/MemberForm';
import { Screen } from '@/components/ui';
import { errorText, useAddDependent, useMembers } from '@/data/hooks';
import type { DependentKind } from '@/data/types';
import { nextFreeColour } from '@/domain/memberInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewMemberScreen() {
  return (
    <NeedsAccess area="people" to="add people">
      <NewMemberForm />
    </NeedsAccess>
  );
}

function NewMemberForm() {
  const members = useMembers();
  const add = useAddDependent();
  // The form keeps its first values, so wait until the colours in use are known.
  if (members.isLoading) return <Screen>{null}</Screen>;
  return (
    <Screen>
      <MemberForm
        initial={{ name: '', kind: 'kid', colour: nextFreeColour((members.data ?? []).map((m) => m.colour)), emoji: null, birthday: '' }}
        kinds={['kid', 'teen', 'pet', 'other']}
        submitLabel="Add to household"
        busy={add.isPending}
        serverError={errorText(add.error)}
        onSubmit={(draft) =>
          add.mutate(
            {
              name: draft.name,
              kind: draft.kind as DependentKind,
              colour: draft.colour,
              emoji: draft.emoji,
              birthday: draft.birthday || null,
            },
            { onSuccess: () => finishForm(`${draft.name} added`) },
          )
        }
      />
    </Screen>
  );
}
