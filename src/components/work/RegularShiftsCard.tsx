import { router } from 'expo-router';
import { View } from 'react-native';

import { LoadState } from '@/components/LoadState';
import { AppText, Button, Card, CardTitle } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useRegularShifts } from '@/data/hooks';
import { parseDate } from '@/domain/eventInput';
import { describeRegularShift, regularShiftNotes } from '@/domain/regularShifts';
import type { Job } from '@/domain/work';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** Shifts that repeat every week or in a roster, so nobody has to add them each time. */
export function RegularShiftsCard({ jobs }: { jobs: Map<string, Job> }) {
  const theme = useTheme();
  const today = useToday();
  const query = useRegularShifts();
  const { data } = query;
  const running = (data ?? []).filter((s) => !s.endsOn || (parseDate(s.endsOn) ?? today) >= today);
  return (
    <Card>
      <CardTitle icon="repeat">Regular shifts</CardTitle>
      <LoadState of={[query]} />
      {data && running.length === 0 ? <AppText muted>Same shifts every week, or a rotating roster? Set them once and Kinroot adds them for you.</AppText> : null}
      {running.map((shift) => {
        const job = jobs.get(shift.jobId);
        const notes = regularShiftNotes(shift, today);
        return (
          <Pressable
            key={shift.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/regular-shift/[id]', params: { id: shift.id } })}
            style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center', minHeight: 48 }}>
            <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: job?.colour ?? theme.colours.border }} />
            <View style={{ flex: 1 }}>
              <AppText>{job?.name ?? 'Archived job'}</AppText>
              <AppText variant="caption" muted>
                {describeRegularShift(shift)}
              </AppText>
              {notes ? (
                <AppText variant="caption" muted>
                  {notes}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        );
      })}
      <Button label={running.length ? 'Add more regular shifts' : 'Set up regular shifts'} variant="secondary" onPress={() => router.push('/regular-shift/new')} />
    </Card>
  );
}
