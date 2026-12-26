import { ChallengesCards } from '@/components/challenges/ChallengesCards';
import { HealthDataCard } from '@/components/health/HealthDataCard';
import { HealthIntro } from '@/components/health/HealthIntro';
import { PhoneHealthCard } from '@/components/health/PhoneHealthCard';
import { SleepCard } from '@/components/health/SleepCard';
import { TodayCard } from '@/components/health/TodayCard';
import { GapsCard, WeekCard } from '@/components/health/WorkoutsCards';
import { Columns, ErrorText, LoadingRows, Screen } from '@/components/ui';
import { useHealthSettings } from '@/data/health';
import { errorText, useMyHousehold } from '@/data/hooks';
import { startOfDay } from '@/domain/recurrence';
import { useNow } from '@/lib/useNow';

/** My Health for adults, private to each of them, and family challenges for everyone. */
export default function HealthScreen() {
  const now = useNow();
  const me = useMyHousehold().data?.me;
  const settings = useHealthSettings();
  const adult = !me || me.kind === 'adult';

  return (
    <Screen columns={adult && settings.data !== undefined} title="Health" subtitle={adult ? 'Workouts, energy and sleep that fit around your day' : 'Move together as a family'}>
      {!adult ? (
        <ChallengesCards now={now} />
      ) : settings.data ? (
        <Columns
          parts={[
            { key: 'today', node: <TodayCard today={startOfDay(now)} /> },
            { key: 'gaps', node: <GapsCard now={now} settings={settings.data} /> },
            { key: 'week', side: true, node: <WeekCard now={now} /> },
            { key: 'challenges', node: <ChallengesCards now={now} /> },
            { key: 'phone', side: true, node: <PhoneHealthCard today={startOfDay(now)} /> },
            { key: 'sleep', side: true, node: <SleepCard now={now} settings={settings.data} /> },
            { key: 'data', side: true, node: <HealthDataCard /> },
          ]}
        />
      ) : settings.data === null ? (
        <Columns
          parts={[
            { key: 'intro', node: <HealthIntro /> },
            { key: 'challenges', side: true, node: <ChallengesCards now={now} /> },
          ]}
        />
      ) : settings.error ? (
        <ErrorText variant="body">{errorText(settings.error)}</ErrorText>
      ) : (
        <LoadingRows rows={5} />
      )}
    </Screen>
  );
}
