import { BriefSettings } from '@/components/brief/BriefSettings';
import { Screen } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';

/** Me > Morning brief. */
export default function BriefSettingsScreen() {
  const me = useMyHousehold().data?.me;
  return <Screen>{me ? <BriefSettings key={me.id} me={me} /> : null}</Screen>;
}
