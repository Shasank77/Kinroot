import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { AppText, Button, Card, CardTitle, ChoiceChips, ErrorText, Screen, TextField } from '@/components/ui';
import { errorText, useCanInvite, useCreateInvite, useMyHousehold } from '@/data/hooks';
import {
  ACCESS_LEVELS,
  ACCESS_ORDER,
  can,
  canGiveAccess,
  defaultInviteAccess,
  isPrimaryHolder,
  normaliseEmail,
  type MemberAccess,
} from '@/domain/access';
import { inviteMessage } from '@/domain/inviteMessage';
import { COPIES_INSTEAD, shareText } from '@/lib/shareText';
import { useTheme } from '@/theme';

export default function InviteScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ kind?: string; memberId?: string }>();
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const primary = isPrimaryHolder(mine?.household, me);
  const invite = useCreateInvite();
  const allowed = useCanInvite().data;
  const [kind, setKind] = useState<'adult' | 'teen'>(params.kind === 'teen' ? 'teen' : 'adult');
  const [chosen, setAccess] = useState<MemberAccess>(defaultInviteAccess(params.kind === 'teen' ? 'teen' : 'adult', primary));
  const [email, setEmail] = useState('');
  const forExistingTeen = !!params.memberId;

  // Never more than the person inviting has themselves.
  const levels = ACCESS_ORDER.filter((level) => canGiveAccess(me, primary, level));

  if (me && (!can(me, 'people', 'edit') || levels.length === 0)) {
    return (
      <Screen>
        <Card>
          <AppText>Ask the primary account holder to invite people to the household.</AppText>
        </Card>
      </Screen>
    );
  }

  if (allowed === false) {
    return (
      <Screen>
        <Card style={{ gap: theme.spacing.sm }}>
          <CardTitle>Sharing is part of the Family plan</CardTitle>
          <AppText>
            Free, Plus and Pro are for one person. With Family, you can invite up to 5 more people, and choose what each of
            them can see and do.
          </AppText>
          <Button label="Compare plans" onPress={() => router.push('/plans')} />
        </Card>
      </Screen>
    );
  }

  const access = levels.includes(chosen) ? chosen : (levels[0] ?? chosen);
  const code = invite.data;
  const typedEmail = email.trim() ? normaliseEmail(email) : null;
  const emailError = email.trim() && !typedEmail ? 'Check the email address.' : undefined;
  const restart = () => invite.reset();

  const message = code
    ? inviteMessage({ code, email: typedEmail, webAddress: Platform.OS === 'web' ? window.location.origin : null })
    : '';

  return (
    <Screen>
      <Card style={{ gap: theme.spacing.md }}>
        {forExistingTeen ? (
          <AppText>This invite lets the teen sign in with their own login.</AppText>
        ) : (
          <ChoiceChips
            label="Who are you inviting?"
            value={kind}
            onChange={(next) => {
              setKind(next);
              setAccess(defaultInviteAccess(next, primary));
              restart();
            }}
            options={[
              { value: 'adult', label: 'An adult' },
              { value: 'teen', label: 'A teen' },
            ]}
          />
        )}
        <ChoiceChips<MemberAccess>
          label="What they can see and do"
          value={access}
          onChange={(next) => {
            setAccess(next);
            restart();
          }}
          options={levels.map((level) => ({ value: level, label: ACCESS_LEVELS[level].label }))}
        />
        <AppText variant="caption" muted>
          {ACCESS_LEVELS[access].description} {primary ? 'You can set each area later in Manage users.' : ''}
        </AppText>
        <TextField
          label="Their email (optional)"
          value={email}
          onChangeText={(next) => {
            setEmail(next);
            restart();
          }}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="name@example.com"
          hint="When they sign in with this address, the invite is waiting for them. Kinroot doesn’t email them; you share it."
          error={emailError}
        />
        {code ? (
          <>
            <AppText variant="caption" muted>
              Invite code, valid for 7 days
            </AppText>
            <AppText variant="display" selectable accessibilityLabel={`Invite code ${code.split('').join(' ')}`}>
              {code}
            </AppText>
            <AppText variant="caption" muted>
              They’ll get this message:
            </AppText>
            <AppText selectable>{message}</AppText>
            <Button label={COPIES_INSTEAD ? 'Copy invite' : 'Share invite'} onPress={() => shareText(message)} />
          </>
        ) : (
          <Button
            label="Create invite"
            loading={invite.isPending}
            disabled={!!emailError}
            onPress={() =>
              invite.mutate({ kind: forExistingTeen ? 'teen' : kind, memberId: params.memberId, access, email: typedEmail })
            }
          />
        )}
        {invite.error ? (
          <ErrorText>
            {errorText(invite.error)}
          </ErrorText>
        ) : null}
      </Card>
    </Screen>
  );
}
