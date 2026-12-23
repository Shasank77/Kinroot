import { AppText, Button, Card } from '@/components/ui';
import { errorText } from '@/data/hooks';
import { useSaveHealthSettings } from '@/data/health';
import { DEFAULT_HEALTH_SETTINGS } from '@/domain/health';
import { useTheme } from '@/theme';

/** Shown until the person agrees to Kinroot saving their health details. */
export function HealthIntro() {
  const theme = useTheme();
  const save = useSaveHealthSettings();
  return (
    <Card style={{ gap: theme.spacing.md }}>
      <AppText variant="subtitle">Health that fits around your day</AppText>
      <AppText>
        Kinroot finds free time for a workout around your shifts and family plans, and suggests when to sleep.
      </AppText>
      <AppText muted>
        If you turn this on, Kinroot saves your workouts, energy, habits and sleep times to your account. Only you can see them.
        Nobody in your household can, including the primary account holder. You can delete them here at any time.
      </AppText>
      {save.error ? <AppText colour={theme.colours.danger}>{errorText(save.error)}</AppText> : null}
      <Button label="Turn on My Health" loading={save.isPending} onPress={() => save.mutate(DEFAULT_HEALTH_SETTINGS)} />
    </Card>
  );
}
