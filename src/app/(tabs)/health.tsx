import { AppText, Card, Screen } from '@/components/ui';

export default function HealthScreen() {
  return (
    <Screen title="Health" subtitle="Workouts that fit around work and family">
      <Card>
        <AppText variant="subtitle">Workout schedule</AppText>
        <AppText muted>
          Plan weekly sessions in the free gaps of your day. This arrives after the first release.
        </AppText>
      </Card>
    </Screen>
  );
}
