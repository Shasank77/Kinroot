import { router } from 'expo-router';

import { Tile, Tiles, waitingTile } from '@/components/ui';
import { useAllJobs, useIncome, useMoney, useMyHousehold, useWorkEntries } from '@/data/hooks';
import { toDateText } from '@/domain/eventInput';
import { formatTimeLeft, nextUp } from '@/domain/nextUp';
import { periodIncome } from '@/domain/pay';
import { addDays, startOfDay } from '@/domain/recurrence';
import { formatClock, formatDayInSentence } from '@/domain/timeline';
import { formatHours, splitHours } from '@/domain/work';
import { formatMoney } from '@/domain/workInput';
import { useShowSection, type SectionRef } from '@/lib/revealError';
import { useNow } from '@/lib/useNow';

interface WorkTilesProps {
  /** Where the shifts and the income are on the page. */
  shifts: SectionRef;
  income: SectionRef;
  /** Goes back to this week, which the tiles are about. */
  onThisWeek(): void;
  /** Pay is part of Plus. */
  showPay: boolean;
}

/** This week's hours and pay, and the next shift. */
export function WorkTiles({ shifts, income, onThisWeek, showPay }: WorkTilesProps) {
  const me = useMyHousehold().data?.me;
  const show = useShowSection();
  const open = (section: SectionRef) => {
    onThisWeek();
    show(section);
  };
  return (
    <Tiles>
      <HoursTile onPress={() => open(shifts)} />
      {showPay ? <PayTile onPress={() => open(income)} /> : null}
      {me ? <NextShiftTile meId={me.id} /> : null}
    </Tiles>
  );
}

/** How far ahead to look for the next shift. */
const DAYS_AHEAD = 14;

/** Monday to Monday around now. */
function thisWeek(now: Date): [Date, Date] {
  const today = startOfDay(now);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  return [monday, addDays(monday, 7)];
}

const partOf = (soFar: number, planned: number) => (soFar + planned > 0 ? soFar / (soFar + planned) : undefined);

/** Hours worked this week, with a bar up to what is planned. */
export function HoursTile({ onPress }: { onPress?: () => void }) {
  const now = useNow();
  const [from, to] = thisWeek(now);
  const work = useWorkEntries(from, to);
  if (!work.data) return <Tile colour="blue" icon="hours" {...waitingTile(work)} label="Hours this week" onPress={onPress} />;
  const { soFar, planned } = splitHours(work.data, from, to, now);
  const detail = planned > 0 ? `${formatHours(planned)} still planned` : soFar > 0 ? 'Nothing more planned' : 'No work this week';
  return <Tile colour="blue" icon="hours" figure={formatHours(soFar)} label="Worked this week" detail={detail} part={partOf(soFar, planned)} onPress={onPress} />;
}

/** Pay for this week's work so far, before tax. For plans with income. */
export function PayTile({ onPress }: { onPress?: () => void }) {
  const now = useNow();
  const [from, to] = thisWeek(now);
  const work = useWorkEntries(from, to);
  const { pays, error } = useIncome(work.data, from, to);
  const { currency } = useMoney();
  if (!work.data || !pays) return <Tile colour="mint" icon="money" {...waitingTile(error ? { error, fetchStatus: 'idle' } : work)} label="Pay this week" onPress={onPress} />;
  const { soFar, planned } = periodIncome(pays, work.data, { start: from, end: to }, now);
  return (
    <Tile
      colour="mint"
      icon="money"
      figure={formatMoney(soFar, currency)}
      label="Earned this week, before tax"
      detail={planned > 0 ? `${formatMoney(planned, currency)} still planned` : undefined}
      part={partOf(soFar, planned)}
      onPress={onPress}
    />
  );
}

/** When the next shift starts, or the one that is on ends. */
export function NextShiftTile({ meId }: { meId: string }) {
  const now = useNow();
  const from = startOfDay(now);
  const work = useWorkEntries(from, addDays(from, DAYS_AHEAD));
  const jobs = useAllJobs();
  if (!work.data || !jobs.data) return <Tile colour="violet" icon="work" {...waitingTile(work.data ? jobs : work)} label="Next shift" />;
  const { current, next } = nextUp(now, { meId, work: work.data, jobs: jobs.data, items: [] });
  const item = current ?? next;
  if (!item) return <Tile colour="violet" icon="work" figure="None" label="Next shift" detail={`In the next ${DAYS_AHEAD} days`} />;
  const { noun, title, start, end } = item;
  return (
    <Tile
      colour="violet"
      icon="work"
      figure={formatClock(current && end ? end : start)}
      label={current ? `Your ${noun} ends` : `Next ${noun}, ${formatDayInSentence(start, now)}`}
      detail={`${title} · ${current && end ? `${formatTimeLeft(end, now)} left` : `in ${formatTimeLeft(start, now)}`}`}
      moving={!!current}
      onPress={() => router.push({ pathname: '/work/[id]', params: { id: item.workId!, date: toDateText(start) } })}
    />
  );
}
