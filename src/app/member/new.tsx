import { MemberForm } from '@/components/members/MemberForm';
import { Screen } from '@/components/ui';
import { errorText, useAddDependent, useMembers } from '@/data/hooks';
import type { DependentKind } from '@/data/types';
import { nextFreeColour } from '@/domain/memberInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewMemberScreen() {
  const members = useMembers().data ?? [];
  const add = useAddDependent();
  return (
    <Screen>
      <MemberForm
        initial={{ name: '', kind: 'kid', colour: nextFreeColour(members.map((m) => m.colour)), birthday: '' }}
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
              birthday: draft.birthday || null,
            },
            { onSuccess: () => finishForm(`${draft.name} added`) },
          )
        }
      />
    </Screen>
  );
}
