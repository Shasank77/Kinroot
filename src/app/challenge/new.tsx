import { NeedsAccess } from '@/components/NoAccess';
import { ChallengeForm } from '@/components/challenges/ChallengeForm';
import { AppText, Screen } from '@/components/ui';
import { useSaveChallenge } from '@/data/challenges';
import { errorText, useMembers } from '@/data/hooks';
import { challengers, newChallengeDraft } from '@/domain/challenges';
import { finishForm } from '@/lib/leaveForm';

export default function NewChallengeScreen() {
  return (
    <NeedsAccess area="schedules" to="start a family challenge">
      <NewChallengeForm />
    </NeedsAccess>
  );
}

function NewChallengeForm() {
  const members = useMembers().data;
  const save = useSaveChallenge();
  return (
    <Screen>
      {members ? (
        <ChallengeForm
          initial={newChallengeDraft(new Date(), challengers(members).length)}
          submitLabel="Start challenge"
          busy={save.isPending}
          serverError={errorText(save.error)}
          onSubmit={(input) => save.mutate({ input }, { onSuccess: () => finishForm('Challenge started') })}
        />
      ) : (
        <AppText muted>Loading…</AppText>
      )}
    </Screen>
  );
}
