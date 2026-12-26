import { useMemo } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { useIncome, useMoney, useMyPlan } from '@/data/hooks';
import { planIncludes } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
import { entryHours, formatHours, type Job, type WorkEntry, type WorkEntryInput } from '@/domain/work';
import { formatMoney } from '@/domain/workInput';

const DRAFT_ID = 'draft';

interface ShiftPreviewProps {
  input: WorkEntryInput;
  job: Job;
  /** The person's other work around that day, because overtime counts the whole day. */
  others: WorkEntry[];
}

/** What an hourly shift comes to while its times are being picked. The pay is part of Plus. */
export function ShiftPreview({ input, job, others }: ShiftPreviewProps) {
  const { currency } = useMoney();
  const showPay = planIncludes(useMyPlan().data ?? 'free', 'plus');
  const shift = useMemo<WorkEntry>(
    () => ({ ...input, id: DRAFT_ID, memberId: job.memberId, regularShiftId: null, off: null, timeOffId: null }),
    [input, job.memberId],
  );
  const entries = useMemo(() => [...others, shift], [others, shift]);
  const day = startOfDay(new Date(input.startsAt));
  const pay = useIncome(showPay ? entries : undefined, addDays(day, -1), addDays(day, 2)).pays?.find((p) => p.entryId === DRAFT_ID);
  const hours = entryHours(shift);
  const extra = !!pay && pay.amount - job.baseRate * hours > 0.01;
  return (
    <View aria-live="polite">
      <AppText variant="subtitle">
        {pay && job.baseRate > 0 ? `${formatHours(hours)}, about ${formatMoney(pay.amount, currency)} before tax` : formatHours(hours)}
      </AppText>
      {extra ? (
        <AppText variant="caption" muted>
          Includes your extra rates for this time.
        </AppText>
      ) : null}
    </View>
  );
}
