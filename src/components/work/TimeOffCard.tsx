import { router } from 'expo-router';

import { LoadState } from '@/components/LoadState';
import { AppText, Button, Card, CardTitle } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useTimeOff } from '@/data/hooks';
import { describeTimeOffDates, TIME_OFF_LABELS } from '@/domain/timeOff';
import { useToday } from '@/lib/useNow';

/** The person's coming days off and holidays. */
export function TimeOffCard({ asksPaid }: { asksPaid: boolean }) {
  const today = useToday();
  const query = useTimeOff(today);
  const { data } = query;
  return (
    <Card>
      <CardTitle icon="dayOff">Days off and holidays</CardTitle>
      <LoadState of={[query]} />
      {data?.length === 0 ? <AppText muted>Plan a day off or a holiday. Your shifts come off those days, and your family sees you’re off.</AppText> : null}
      {data?.map((off) => (
        <Pressable
          key={off.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/time-off/[id]', params: { id: off.id } })}
          style={{ minHeight: 48, justifyContent: 'center' }}>
          <AppText>{off.title ? `${TIME_OFF_LABELS[off.kind]}: ${off.title}` : TIME_OFF_LABELS[off.kind]}</AppText>
          <AppText variant="caption" muted>
            {describeTimeOffDates(off, today)}
            {asksPaid ? (off.paid ? ' · Paid leave' : ' · Not paid') : ''}
          </AppText>
        </Pressable>
      ))}
      <Button label="Plan time off" variant="secondary" onPress={() => router.push('/time-off/new')} />
    </Card>
  );
}
