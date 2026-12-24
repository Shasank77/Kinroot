import { NeedsAccess } from '@/components/NoAccess';
import { JobForm } from '@/components/work/JobForm';
import { Screen } from '@/components/ui';
import { errorText, useJobs, useMoney, useMyHousehold, useSaveJob } from '@/data/hooks';
import { nextFreeColour } from '@/domain/memberInput';
import { EMPTY_RATES, jobDraftToInput, newJobDraft, ratesToRules } from '@/domain/workInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewJobScreen() {
  return (
    <NeedsAccess area="workTimes" level="own" adultsOnly to="add jobs">
      <NewJobForm />
    </NeedsAccess>
  );
}

function NewJobForm() {
  const jobs = useJobs();
  const save = useSaveJob();
  const { currency, settings } = useMoney();
  const household = useMyHousehold();
  // The form keeps its first values, so wait until the currency and the colours in use are known. The currency can come from the household's country.
  if (!settings || household.isPending || jobs.isLoading) return <Screen>{null}</Screen>;
  return (
    <Screen>
      <JobForm
        initial={newJobDraft(nextFreeColour((jobs.data ?? []).map((j) => j.colour)), currency)}
        initialRates={EMPTY_RATES}
        submitLabel="Add job or client"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft, rates) =>
          save.mutate({ input: jobDraftToInput(draft), rules: ratesToRules(rates) }, { onSuccess: () => finishForm(`${draft.name.trim()} added`) })
        }
      />
    </Screen>
  );
}
