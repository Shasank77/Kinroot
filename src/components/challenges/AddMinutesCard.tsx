import { useState } from 'react';
import { Switch, View } from 'react-native';

import { AppText, Button, Card, ChoiceChips, ErrorText, MemberChips, TextField } from '@/components/ui';
import { canShareMinutes, useAddChallengeMinutes } from '@/data/challenges';
import { useHealthSettings, usePhoneHealthChoices, useSavePhoneHealthChoices } from '@/data/health';
import { errorText, useMembers, useMyHousehold } from '@/data/hooks';
import { can } from '@/domain/access';
import { challengers, parseMinutes, type Challenge } from '@/domain/challenges';
import { toDateText } from '@/domain/eventInput';
import { addDays, startOfDay } from '@/domain/recurrence';
import { useTheme } from '@/theme';

const QUICK = ['10', '20', '30', '45', '60'].map((value) => ({ value, label: `${value} min` }));

/** Adds minutes for yourself, or for anyone if you can change activities. */
export function AddMinutesCard({ challenge, now }: { challenge: Challenge; now: Date }) {
  const theme = useTheme();
  const me = useMyHousehold().data?.me;
  const members = challengers(useMembers().data ?? []);
  const add = useAddChallengeMinutes();
  const [who, setWho] = useState<string>();
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState<string>();

  const today = startOfDay(now);
  const days = [
    { value: toDateText(today), label: 'Today' },
    { value: toDateText(addDays(today, -1)), label: 'Yesterday' },
  ].filter((d) => challenge.startsOn <= d.value && d.value <= challenge.endsOn);
  const [picked, setPicked] = useState<string>();
  const onDate = days.find((d) => d.value === picked)?.value ?? days[0]?.value;
  const memberId = who ?? me?.id;
  if (!me || !memberId || !onDate) return null;

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <AppText variant="subtitle">Add active minutes</AppText>
      {can(me, 'schedules', 'edit') ? (
        <MemberChips label="Who moved?" members={members} selected={[memberId]} mode="single" onChange={(ids) => setWho(ids[0] ?? memberId)} />
      ) : null}
      {days.length > 1 ? <ChoiceChips label="When" value={onDate} onChange={setPicked} options={days} /> : null}
      <ChoiceChips label="How long" value={minutes} onChange={setMinutes} options={QUICK} />
      <TextField label="Or type the minutes" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" error={error} />
      {add.error ? <ErrorText variant="body">{errorText(add.error)}</ErrorText> : null}
      <Button
        label="Add minutes"
        loading={add.isPending}
        onPress={() => {
          const amount = parseMinutes(minutes);
          setError(amount ? undefined : 'Enter 1 to 600 minutes.');
          if (amount) add.mutate({ challengeId: challenge.id, memberId, onDate, minutes: amount }, { onSuccess: () => setMinutes('') });
        }}
      />
      <ShareSwitch />
    </Card>
  );
}

/** Off until the person turns it on, and only once My Health is on. */
function ShareSwitch() {
  const theme = useTheme();
  const healthOn = !!useHealthSettings().data;
  const choices = usePhoneHealthChoices().data;
  const save = useSavePhoneHealthChoices();
  if (!canShareMinutes || !healthOn || !choices) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <AppText>Add mine by itself</AppText>
        <AppText variant="caption" muted>
          Uses your finished workouts, and your phone’s active minutes if you connected them. Your household sees only the number of minutes.
        </AppText>
      </View>
      <Switch
        accessibilityLabel="Add my active minutes by itself"
        value={choices.shareMinutes}
        onValueChange={(shareMinutes) => save.mutate({ shareMinutes })}
        trackColor={{ true: theme.colours.primaryFill, false: theme.colours.border }}
      />
    </View>
  );
}
