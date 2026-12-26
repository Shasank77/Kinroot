import { AppText, Button, LoadingScreen, Screen } from '@/components/ui';
import { errorText, useMyHousehold } from '@/data/hooks';

/** The parts of a query that say why there is nothing to show. */
interface Loadable {
  data: unknown;
  error: unknown;
  fetchStatus: 'fetching' | 'paused' | 'idle';
  refetch(): unknown;
}

interface MissingItemProps {
  /** Everything the page needs before it can show the item. */
  needs: Loadable[];
  /** True while something else the page needs is still being read from the device. */
  waiting?: boolean;
  /** Said only once everything has loaded, such as "This event no longer exists." */
  gone: string;
}

/** What an item's page shows without the item: still loading, offline, failed to load, or really gone. */
export function MissingItem({ needs, waiting = false, gone }: MissingItemProps) {
  const household = useMyHousehold();
  const missing = [household, ...needs].filter((query) => query.data === undefined);
  const failed = missing.filter((query) => query.error);
  if (failed.length > 0) {
    return (
      <Screen>
        <AppText muted>{errorText(failed[0].error)}</AppText>
        <Button label="Try again" variant="secondary" onPress={() => failed.forEach((query) => query.refetch())} />
      </Screen>
    );
  }
  const offline = missing.some((query) => query.fetchStatus === 'paused');
  if (!offline && (waiting || household.data === undefined || missing.some((query) => query.fetchStatus === 'fetching'))) return <LoadingScreen />;
  return (
    <Screen>
      <AppText muted>{offline ? 'This isn’t saved on this device yet. It opens when you’re back online.' : gone}</AppText>
    </Screen>
  );
}
