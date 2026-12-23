import { HealthDataCard } from '@/components/health/HealthDataCard';
import { HealthIntro } from '@/components/health/HealthIntro';
import { SleepCard } from '@/components/health/SleepCard';
import { TodayCard } from '@/components/health/TodayCard';
import { GapsCard, WeekCard } from '@/components/health/WorkoutsCards';
import { AppText, Card, Screen } from '@/components/ui';
import { useHealthSettings } from '@/data/health';
import { errorText, useMyHousehold } from '@/data/hooks';
import { startOfDay } from '@/domain/recurrence';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

export default function HealthScreen() {
  const theme = useTheme();
  const now = useNow();
  const me = useMyHousehold().data?.me;
  const settings = useHealthSettings();

  return (
    <Screen title="Health" subtitle="Workouts, energy and sleep that fit around your day">
      {me && me.kind !== 'adult' ? (
        <Card>
          <AppText muted>My Health is for adults in the household.</AppText>
        </Card>
      ) : settings.data ? (
        <>
          <TodayCard today={startOfDay(now)} />
          <GapsCard now={now} settings={settings.data} />
          <WeekCard now={now} />
          <SleepCard now={now} settings={settings.data} />
          <HealthDataCard />
        </>
      ) : settings.data === null ? (
        <HealthIntro />
      ) : settings.error ? (
        <AppText colour={theme.colours.danger}>{errorText(settings.error)}</AppText>
      ) : (
        <AppText muted>Loading…</AppText>
      )}
    </Screen>
  );
}
