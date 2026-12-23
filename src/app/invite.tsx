import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';

import { AppText, Button, Card, ChoiceChips, Screen } from '@/components/ui';
import { errorText, useCreateInvite, useMyHousehold } from '@/data/hooks';
import { useTheme } from '@/theme';

export default function InviteScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ kind?: string; memberId?: string }>();
  const me = useMyHousehold().data?.me;
  const invite = useCreateInvite();
  const [kind, setKind] = useState<'adult' | 'teen'>(params.kind === 'teen' ? 'teen' : 'adult');
  const forExistingTeen = !!params.memberId;

  if (me && me.kind !== 'adult') {
    return (
      <Screen>
        <Card>
          <AppText>Only adults can invite people to the household.</AppText>
        </Card>
      </Screen>
    );
  }

  const code = invite.data;

  return (
    <Screen>
      <Card style={{ gap: theme.spacing.md }}>
        {forExistingTeen ? (
          <AppText>This code lets the teen sign in with their own login and update their own schedule.</AppText>
        ) : (
          <ChoiceChips
            label="Who are you inviting?"
            value={kind}
            onChange={(next) => {
              setKind(next);
              invite.reset();
            }}
            options={[
              { value: 'adult', label: 'An adult' },
              { value: 'teen', label: 'A teen' },
            ]}
          />
        )}
        {code ? (
          <>
            <AppText variant="caption" muted>
              Invite code, valid for 7 days
            </AppText>
            <AppText variant="display" selectable accessibilityLabel={`Invite code ${code.split('').join(' ')}`}>
              {code}
            </AppText>
            <Button
              label="Share code"
              onPress={() =>
                Share.share({
                  message: `Join our household on Kinroot. After you sign in, choose "Join with a code" and enter ${code}.`,
                })
              }
            />
          </>
        ) : (
          <Button
            label="Create invite code"
            loading={invite.isPending}
            onPress={() => invite.mutate({ kind: forExistingTeen ? 'teen' : kind, memberId: params.memberId })}
          />
        )}
        {invite.error ? (
          <AppText variant="caption" colour={theme.colours.danger}>
            {errorText(invite.error)}
          </AppText>
        ) : null}
      </Card>
    </Screen>
  );
}
