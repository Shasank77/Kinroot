import { DeleteAccountCard } from '@/components/account/DeleteAccountCard';
import { LeaveHouseholdCard } from '@/components/account/LeaveHouseholdCard';
import { SignInCard } from '@/components/account/SignInCard';
import { Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';

/** Me > Sign-in and account. */
export default function AccountScreen() {
  const { sampleMode } = useAuth();
  return (
    <Screen>
      <SignInCard />
      {sampleMode ? null : <LeaveHouseholdCard />}
      {sampleMode ? null : <DeleteAccountCard />}
    </Screen>
  );
}
