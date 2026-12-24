import { AboutCard } from '@/components/account/AboutCard';
import { DeleteAccountCard } from '@/components/account/DeleteAccountCard';
import { LeaveHouseholdCard } from '@/components/account/LeaveHouseholdCard';
import { LocationCard } from '@/components/account/LocationCard';
import { ManageUsersCard } from '@/components/account/ManageUsersCard';
import { SignInCard } from '@/components/account/SignInCard';
import { BriefSettings } from '@/components/brief/BriefSettings';
import { PhoneCalendarSettings } from '@/components/calendar/PhoneCalendarSettings';
import { HelpCard } from '@/components/help/HelpCard';
import { PlansCard } from '@/components/plans/PlansCard';
import { ReminderSettings } from '@/components/reminders/ReminderSettings';
import { Screen } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';
import { useAuth } from '@/lib/auth';

export default function MeScreen() {
  const { sampleMode } = useAuth();
  const me = useMyHousehold().data?.me;
  return (
    <Screen title="Me" subtitle="Your profile, brief time, reminders, location, calendars and plan">
      <SignInCard />
      <HelpCard />
      <ManageUsersCard />
      {me ? <BriefSettings key={me.id} me={me} /> : null}
      {me ? <ReminderSettings key={`reminders-${me.id}`} me={me} /> : null}
      <LocationCard />
      <PhoneCalendarSettings />
      <PlansCard />
      <AboutCard />
      {!sampleMode ? <LeaveHouseholdCard /> : null}
      {!sampleMode ? <DeleteAccountCard /> : null}
    </Screen>
  );
}

