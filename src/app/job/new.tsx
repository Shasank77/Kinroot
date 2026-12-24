import { JobForm } from '@/components/work/JobForm';
import { Screen } from '@/components/ui';
import { errorText, useJobs, useMoney, useSaveJob } from '@/data/hooks';
import { nextFreeColour } from '@/domain/memberInput';
import { EMPTY_RATES, jobDraftToInput, newJobDraft, ratesToRules } from '@/domain/workInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewJobScreen() {
  const jobs = useJobs().data ?? [];
  const save = useSaveJob();
  const { currency, settings } = useMoney();
  // The form keeps its first values, so wait until the currency is known.
  if (!settings) return <Screen>{null}</Screen>;
  return (
    <Screen>
      <JobForm
        initial={newJobDraft(nextFreeColour(jobs.map((j) => j.colour)), currency)}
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
