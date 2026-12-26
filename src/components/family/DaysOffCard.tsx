import { AppText, Card, CardTitle } from '@/components/ui';
import { useBusyBlocks, useMyHousehold } from '@/data/hooks';
import { dayRanges, LOOK_AHEAD_DAYS, sharedDaysOff, whoIsOff } from '@/domain/daysOff';
import { addDays } from '@/domain/recurrence';
import { useToday } from '@/lib/useNow';

import { useNamesFor } from './useNamesFor';

const DAYS = 28;
const SHOWN = 6;

/** The days everyone who works is off. Only for people who can see others' work times, and once shifts are known. */
export function DaysOffCard() {
  const today = useToday();
  const me = useMyHousehold().data?.me;
  const work = useBusyBlocks(addDays(today, -1), addDays(today, LOOK_AHEAD_DAYS)).data;
  const { memberIds, days } = sharedDaysOff(work ?? [], today, DAYS);
  const names = useNamesFor(memberIds);
  // One's own days off are on Work already.
  if (memberIds.length === 0 || (memberIds.length === 1 && memberIds[0] === me?.id)) return null;
  const ranges = dayRanges(days);
  const more = ranges.length - SHOWN;
  return (
    <Card>
      <CardTitle>{memberIds.length > 1 ? 'Days off together' : 'Days off'}</CardTitle>
      {ranges.length ? (
        <>
          <AppText>{`${whoIsOff(names)}:`}</AppText>
          <AppText variant="subtitle">
            {ranges.slice(0, SHOWN).join('\n')}
            {more > 0 ? `\nand ${more} more ${more === 1 ? 'time' : 'times'}` : ''}
          </AppText>
        </>
      ) : (
        <AppText>{`No ${memberIds.length > 1 ? 'shared ' : ''}days off in the next 4 weeks.`}</AppText>
      )}
      <AppText variant="caption" muted>
        From the shifts in Kinroot, for the next 4 weeks. The morning after a night shift doesn’t count.
      </AppText>
    </Card>
  );
}
