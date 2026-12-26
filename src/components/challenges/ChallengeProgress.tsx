import { View } from 'react-native';

import { AppText, Avatar, ProgressRing } from '@/components/ui';
import { useMembers } from '@/data/hooks';
import { challengers, describeChallenge, minutesByMember, totalMinutes, type Challenge } from '@/domain/challenges';
import { useTheme } from '@/theme';

/** One ring for the whole family, then what each person added, in household order so it is never a ranking. */
export function ChallengeProgress({ challenge, now }: { challenge: Challenge; now: Date }) {
  const theme = useTheme();
  const members = challengers(useMembers().data ?? []);
  const each = minutesByMember(challenge);
  const total = totalMinutes(challenge);
  const share = Math.min(1, total / challenge.goalMinutes);
  // People who left, or whom this person can't see, still count.
  const others = total - members.reduce((sum, m) => sum + (each.get(m.id) ?? 0), 0);
  const number = (n: number) => n.toLocaleString('en-AU');

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <ProgressRing label={challenge.title} done={total} total={challenge.goalMinutes} size={64} text={`${Math.floor(share * 100)}%`} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText>
            {number(total)} of {number(challenge.goalMinutes)} active minutes
          </AppText>
          <AppText variant="caption" colour={theme.colours.primary}>
            {describeChallenge(challenge, now)}
          </AppText>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.spacing.lg, rowGap: theme.spacing.sm }}>
        {members.map((m) => (
          <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
            <Avatar name={m.name} colour={m.colour} emoji={m.emoji} size={24} />
            <AppText variant="caption">
              {m.name} {number(each.get(m.id) ?? 0)}
            </AppText>
          </View>
        ))}
        {others > 0 ? <AppText variant="caption">Others {number(others)}</AppText> : null}
      </View>
    </View>
  );
}
