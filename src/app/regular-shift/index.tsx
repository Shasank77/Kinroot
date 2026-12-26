import { NeedsAccess } from '@/components/NoAccess';
import { Screen } from '@/components/ui';
import { RegularShiftsCard } from '@/components/work/RegularShiftsCard';
import { useAllJobs } from '@/data/hooks';

/** Work > Regular shifts. */
export default function RegularShiftsScreen() {
  const jobs = useAllJobs().data ?? [];
  return (
    <NeedsAccess area="workTimes" level="own" adultsOnly to="regular shifts">
      <Screen refreshes>
        <RegularShiftsCard jobs={new Map(jobs.map((j) => [j.id, j]))} />
      </Screen>
    </NeedsAccess>
  );
}
