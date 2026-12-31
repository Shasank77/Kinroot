import { router } from 'expo-router';

import { View } from 'react-native';

import { AppText, Button, Card, CardTitle, ErrorText, TierBadge } from '@/components/ui';
import { useChallenges } from '@/data/challenges';
import { errorText, useMyHousehold, useMyPlan } from '@/data/hooks';
import { can } from '@/domain/access';
import { toDateText } from '@/domain/eventInput';
import { isRunning, type Challenge } from '@/domain/challenges';
import { planIncludes } from '@/domain/plans';

import { ChallengeProgress } from './ChallengeProgress';

/** The household's challenges on the Health tab, for everyone with a sign-in. */
export function ChallengesCards({ now }: { now: Date }) {
  const challenges = useChallenges();
  const me = useMyHousehold().data?.me;
  const canStart = can(me, 'schedules', 'edit');
  const included = planIncludes(useMyPlan().data ?? 'free', 'pro');
  const today = toDateText(now);
  const list = challenges.data;
  const current = (list ?? []).some((c) => c.endsOn >= today);

  return (
    <>
      {(list ?? []).map((c) => (
        <ChallengeCard key={c.id} challenge={c} now={now} running={isRunning(c, today)} />
      ))}
      {challenges.error ? (
        <Card>
          <CardTitle icon="challenge">Family challenge</CardTitle>
          <ErrorText variant="body">{errorText(challenges.error)}</ErrorText>
        </Card>
      ) : list && !current ? (
        <Card>
          <CardTitle icon="challenge">Family challenge</CardTitle>
          <AppText muted>
            {canStart
              ? 'Add up everyone’s active minutes towards one goal. No ranking, weight or calories.'
              : 'No challenge right now. Ask someone who can change activities to start one.'}
          </AppText>
          {canStart && included ? (
            <Button label="Start a challenge" onPress={() => router.push('/challenge/new')} />
          ) : canStart ? (
            <TierBadge tier="pro" />
          ) : null}
        </Card>
      ) : null}
    </>
  );
}

function ChallengeCard({ challenge, now, running }: { challenge: Challenge; now: Date; running: boolean }) {
  return (
    <Card>
      <View>
        <CardTitle icon="challenge">{challenge.title}</CardTitle>
        <AppText variant="caption" muted>
          Family challenge
        </AppText>
      </View>
      <ChallengeProgress challenge={challenge} now={now} />
      <Button
        label={running ? 'Add active minutes' : 'Open challenge'}
        variant="secondary"
        onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
      />
    </Card>
  );
}
