import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { LoadFailed } from '@/components/LoadFailed';
import { AppText, Button, Card, ChoiceChips, Screen, TextField } from '@/components/ui';
import { errorText, useAcceptEmailInvite, useCreateHousehold, useJoinHousehold, useMyHousehold, useMyInvites } from '@/data/hooks';
import { ACCESS_LEVELS } from '@/domain/access';
import { AU_STATES, isValidInviteCode, validateName } from '@/domain/memberInput';
import type { PendingSetup } from '@/domain/signIn';
import { useAuth } from '@/lib/auth';
import { clearPendingSetup, usePendingSetup } from '@/lib/pendingSetup';
import { useTheme } from '@/theme';

type Mode = 'create' | 'join';

export default function OnboardingScreen() {
  const { session } = useAuth();
  const pending = usePendingSetup(session?.user.email);
  if (pending === undefined) return <Loading />;
  return <SetupForm pending={pending} />;
}

function Loading() {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colours.background }}>
      <ActivityIndicator color={theme.colours.primary} />
    </View>
  );
}

/** Starts with the name and invitation code typed before signing in, if any. */
function SetupForm({ pending }: { pending: PendingSetup | null }) {
  const theme = useTheme();
  const { session, sampleMode, signOut } = useAuth();
  const myHousehold = useMyHousehold();
  const create = useCreateHousehold();
  const join = useJoinHousehold();
  const invites = useMyInvites().data ?? [];
  const accept = useAcceptEmailInvite();
  const [mode, setMode] = useState<Mode>(pending?.inviteCode ? 'join' : 'create');
  const [displayName, setDisplayName] = useState(pending?.displayName ?? '');
  const [householdName, setHouseholdName] = useState('');
  const [state, setState] = useState<string>('NSW');
  const [code, setCode] = useState(pending?.inviteCode ?? '');

  if (!sampleMode && !session) return <Redirect href="/welcome" />;
  if (myHousehold.data) return <Redirect href="/" />;
  // Only offer a new household once it's certain the person has none.
  if (myHousehold.isLoading) return <Loading />;
  if (!myHousehold.isSuccess) return <LoadFailed onRetry={() => myHousehold.refetch()} />;

  // Leaving this page can come before mutate's own callbacks, so tidy up on the promise.
  const done = () => clearPendingSetup().catch(() => undefined);

  const nameError = displayName ? validateName(displayName) : undefined;
  const busy = create.isPending || join.isPending || accept.isPending;
  const error = errorText(create.error ?? join.error ?? accept.error);
  const canCreate = !validateName(displayName) && !validateName(householdName);
  const canJoin = !validateName(displayName) && isValidInviteCode(code);

  return (
    <Screen title="Welcome to Kinroot" subtitle="Set up your household, or join one you've been invited to">
      {invites.map((inv) => (
        <Card key={inv.id} style={{ gap: theme.spacing.sm }}>
          <AppText variant="subtitle">You’re invited to {inv.householdName}</AppText>
          <AppText muted>
            {inv.invitedBy ? `${inv.invitedBy} invited you. ` : ''}
            {ACCESS_LEVELS[inv.access].label} access: {ACCESS_LEVELS[inv.access].description}
          </AppText>
          <Button
            label={`Join ${inv.householdName}`}
            loading={accept.isPending}
            disabled={!!validateName(displayName)}
            onPress={() =>
              accept.mutateAsync({ inviteId: inv.id, displayName }).then(done, () => undefined)
            }
          />
          {validateName(displayName) ? (
            <AppText variant="caption" muted>
              Add your name below first.
            </AppText>
          ) : null}
        </Card>
      ))}
      <ChoiceChips<Mode>
        label="How would you like to start?"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'create', label: 'Start a household' },
          { value: 'join', label: 'Join with a code' },
        ]}
      />
      <Card style={{ gap: theme.spacing.md }}>
        <TextField
          label="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          autoComplete="name"
          placeholder="Sam"
          error={nameError}
        />
        {mode === 'create' ? (
          <>
            <TextField
              label="Household name"
              value={householdName}
              onChangeText={setHouseholdName}
              placeholder="The Smith home"
            />
            <ChoiceChips
              label="State (for public holidays)"
              value={state}
              onChange={setState}
              options={AU_STATES.map((s) => ({ value: s, label: s }))}
            />
            <Button
              label="Create household"
              loading={busy}
              disabled={!canCreate}
              onPress={() =>
                create
                  .mutateAsync({ name: householdName, displayName, timeZone: deviceTimeZone(), state })
                  .then(done)
                  .then(() => router.replace('/family'), () => undefined)
              }
            />
          </>
        ) : (
          <>
            <TextField
              label="Invitation code"
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              placeholder="8 letters or numbers"
              hint="Ask an adult in the household for one. They can make it in Me > Manage users."
            />
            <Button
              label="Join household"
              loading={busy}
              disabled={!canJoin}
              onPress={() => join.mutateAsync({ code, displayName }).then(done, () => undefined)}
            />
          </>
        )}
        {error ? (
          <AppText variant="caption" colour={theme.colours.danger}>
            {error}
          </AppText>
        ) : null}
      </Card>
      {!sampleMode ? (
        <Button label={`Not ${session?.user.email}? Sign out`} variant="secondary" onPress={signOut} />
      ) : null}
    </Screen>
  );
}

function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Australia/Sydney';
  } catch {
    return 'Australia/Sydney';
  }
}
