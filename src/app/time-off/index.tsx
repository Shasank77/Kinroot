import { NeedsAccess } from '@/components/NoAccess';
import { Screen } from '@/components/ui';
import { TimeOffCard } from '@/components/work/TimeOffCard';
import { useJobs } from '@/data/hooks';

/** Work > Days off and holidays. */
export default function TimeOffScreen() {
  const jobs = useJobs().data;
  return (
    <NeedsAccess area="workTimes" level="own" adultsOnly to="time off">
      <Screen refreshes>
        <TimeOffCard asksPaid={!!jobs?.some((j) => j.kind === 'employer')} />
      </Screen>
    </NeedsAccess>
  );
}
