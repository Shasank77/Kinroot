import { View } from 'react-native';

import { AppText, Button, Card, CardTitle, ErrorText } from '@/components/ui';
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
      <CardTitle>Health that fits around your day</CardTitle>
      <AppText>
        Kinroot finds free time for a workout around your shifts and family plans, and suggests when to sleep.
      </AppText>
      <View accessible style={{ gap: theme.spacing.xs, borderWidth: 1, borderColor: theme.colours.primary, borderRadius: theme.radii.md, padding: theme.spacing.md }}>
        <AppText variant="caption" colour={theme.colours.primary}>
          What it looks like, with a made-up day
        </AppText>
        <AppText>Thursday, 4:30 pm: 30 min walk</AppText>
        <AppText variant="caption" muted>
          You finish work at 4:00 pm, and dinner with Nan is at 6:30 pm.
        </AppText>
      </View>
      <AppText muted>
        If you turn this on, Kinroot saves your workouts, energy, habits and sleep times to your account. Only you can see them.
        Nobody in your household can, including the primary account holder. You can delete them here at any time.
      </AppText>
      {save.error ? <ErrorText variant="body">{errorText(save.error)}</ErrorText> : null}
      <Button label="Turn on My Health" loading={save.isPending} onPress={() => save.mutate(DEFAULT_HEALTH_SETTINGS)} />
    </Card>
  );
}
