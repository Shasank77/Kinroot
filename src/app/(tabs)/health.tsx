import { ChallengesCards } from '@/components/challenges/ChallengesCards';
import { HealthDataCard } from '@/components/health/HealthDataCard';
import { HealthIntro } from '@/components/health/HealthIntro';
import { PhoneHealthCard } from '@/components/health/PhoneHealthCard';
import { SleepCard } from '@/components/health/SleepCard';
import { TodayCard } from '@/components/health/TodayCard';
import { GapsCard, WeekCard } from '@/components/health/WorkoutsCards';
import { AppText, Screen } from '@/components/ui';
import { useHealthSettings } from '@/data/health';
import { errorText, useMyHousehold } from '@/data/hooks';
import { startOfDay } from '@/domain/recurrence';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** My Health for adults, private to each of them, and family challenges for everyone. */
export default function HealthScreen() {
  const theme = useTheme();
  const now = useNow();
  const me = useMyHousehold().data?.me;
  const settings = useHealthSettings();
  const adult = !me || me.kind === 'adult';

  return (
    <Screen title="Health" subtitle={adult ? 'Workouts, energy and sleep that fit around your day' : 'Move together as a family'}>
      {!adult ? (
        <ChallengesCards now={now} />
      ) : settings.data ? (
        <>
          <TodayCard today={startOfDay(now)} />
          <GapsCard now={now} settings={settings.data} />
          <WeekCard now={now} />
          <ChallengesCards now={now} />
          <PhoneHealthCard today={startOfDay(now)} />
          <SleepCard now={now} settings={settings.data} />
          <HealthDataCard />
        </>
      ) : settings.data === null ? (
        <>
          <HealthIntro />
          <ChallengesCards now={now} />
        </>
      ) : settings.error ? (
        <AppText colour={theme.colours.danger}>{errorText(settings.error)}</AppText>
      ) : (
        <AppText muted>Loading…</AppText>
      )}
    </Screen>
  );
}
