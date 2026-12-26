import { ReminderSettings } from '@/components/reminders/ReminderSettings';
import { Screen } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';

/** Me > Activity reminders. */
export default function ReminderSettingsScreen() {
  const me = useMyHousehold().data?.me;
  return <Screen>{me ? <ReminderSettings key={me.id} me={me} /> : null}</Screen>;
}
