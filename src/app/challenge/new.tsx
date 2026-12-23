import { router } from 'expo-router';

import { ChallengeForm } from '@/components/challenges/ChallengeForm';
import { AppText, Screen } from '@/components/ui';
import { useSaveChallenge } from '@/data/challenges';
import { errorText, useMembers } from '@/data/hooks';
import { challengers, newChallengeDraft } from '@/domain/challenges';

export default function NewChallengeScreen() {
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
          onSubmit={(input) => save.mutate({ input }, { onSuccess: () => router.back() })}
        />
      ) : (
        <AppText muted>Loading…</AppText>
      )}
    </Screen>
  );
}
