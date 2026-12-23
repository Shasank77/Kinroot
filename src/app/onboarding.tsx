import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { AppText, Button, Card, ChoiceChips, Screen, TextField } from '@/components/ui';
import { errorText, useAcceptEmailInvite, useCreateHousehold, useJoinHousehold, useMyHousehold, useMyInvites } from '@/data/hooks';
import { ACCESS_LEVELS } from '@/domain/access';
import { AU_STATES, isValidInviteCode, validateName } from '@/domain/memberInput';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme';

type Mode = 'create' | 'join';

export default function OnboardingScreen() {
  const theme = useTheme();
  const { session, sampleMode } = useAuth();
  const myHousehold = useMyHousehold();
  const create = useCreateHousehold();
  const join = useJoinHousehold();
  const invites = useMyInvites().data ?? [];
  const accept = useAcceptEmailInvite();
  const [mode, setMode] = useState<Mode>('create');
  const [displayName, setDisplayName] = useState('');
  const [householdName, setHouseholdName] = useState('');
  const [state, setState] = useState<string>('NSW');
  const [code, setCode] = useState('');

  if (!sampleMode && !session) return <Redirect href="/sign-in" />;
  if (myHousehold.data) return <Redirect href="/" />;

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
              accept.mutate({ inviteId: inv.id, displayName }, { onSuccess: () => router.replace('/') })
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
              placeholder="The Ghimire home"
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
                create.mutate(
                  { name: householdName, displayName, timeZone: deviceTimeZone(), state },
                  { onSuccess: () => router.replace('/family') },
                )
              }
            />
          </>
        ) : (
          <>
            <TextField
              label="Invite code"
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              placeholder="8 letters or numbers"
              hint="Ask an adult in the household to send you one from Family > Invite."
            />
            <Button
              label="Join household"
              loading={busy}
              disabled={!canJoin}
              onPress={() => join.mutate({ code, displayName }, { onSuccess: () => router.replace('/') })}
            />
          </>
        )}
        {error ? (
          <AppText variant="caption" colour={theme.colours.danger}>
            {error}
          </AppText>
        ) : null}
      </Card>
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
