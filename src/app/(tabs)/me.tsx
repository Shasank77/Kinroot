import { AboutCard } from '@/components/account/AboutCard';
import { DeleteAccountCard } from '@/components/account/DeleteAccountCard';
import { LocationCard } from '@/components/account/LocationCard';
import { ManageUsersCard } from '@/components/account/ManageUsersCard';
import { BriefSettings } from '@/components/brief/BriefSettings';
import { PhoneCalendarSettings } from '@/components/calendar/PhoneCalendarSettings';
import { HelpCard } from '@/components/help/HelpCard';
import { PlansCard } from '@/components/plans/PlansCard';
import { ReminderSettings } from '@/components/reminders/ReminderSettings';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';
import { useAuth } from '@/lib/auth';

export default function MeScreen() {
  const { session, sampleMode, signOut, stopExploring } = useAuth();
  const me = useMyHousehold().data?.me;
  return (
    <Screen title="Me" subtitle="Your profile, brief time, reminders, location, calendars and plan">
      <Card>
        <AppText variant="subtitle">{me?.name ?? 'You'}</AppText>
        <AppText muted>{sampleMode ? 'Sample mode: nothing is saved.' : session?.user.email}</AppText>
        {sampleMode ? (
          <Button label="Back to sign in" variant="secondary" onPress={stopExploring} />
        ) : (
          <Button label="Sign out" variant="secondary" onPress={signOut} />
        )}
      </Card>
      <HelpCard />
      <ManageUsersCard />
      {me ? <BriefSettings key={me.id} me={me} /> : null}
      {me ? <ReminderSettings key={`reminders-${me.id}`} me={me} /> : null}
      <LocationCard />
      <PhoneCalendarSettings />
      <PlansCard />
      <AboutCard />
      {!sampleMode ? <DeleteAccountCard /> : null}
    </Screen>
  );
}

