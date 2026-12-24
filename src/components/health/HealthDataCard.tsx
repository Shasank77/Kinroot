import { AppText, Button, Card, ErrorText } from '@/components/ui';
import { useDeleteHealthData } from '@/data/health';
import { errorText } from '@/data/hooks';
import { confirm } from '@/lib/confirm';

/** What My Health is not, and the way out of it. */
export function HealthDataCard() {
  const remove = useDeleteHealthData();
  return (
    <Card>
      <AppText variant="caption" muted>
        Only you can see what’s on this page, apart from the family challenge. Kinroot offers general ideas, not medical advice. If you have a health condition or are
        worried about your sleep, talk to your doctor.
      </AppText>
      {remove.error ? <ErrorText variant="body">{errorText(remove.error)}</ErrorText> : null}
      <Button
        label="Turn off and delete my health data"
        variant="secondary"
        loading={remove.isPending}
        onPress={async () => {
          if (await confirm('Delete your health data?', 'Your workouts, energy, habits and sleep settings are deleted for good, and so are minutes your phone added to a family challenge.', 'Delete')) {
            remove.mutate();
          }
        }}
      />
    </Card>
  );
}
