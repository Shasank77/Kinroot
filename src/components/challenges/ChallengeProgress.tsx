import { View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { useMembers } from '@/data/hooks';
import { challengers, describeChallenge, minutesByMember, totalMinutes, type Challenge } from '@/domain/challenges';
import { useTheme } from '@/theme';

/** One bar for the whole family, then what each person added, in household order so it is never a ranking. */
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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.md, flexWrap: 'wrap' }}>
        <AppText>
          {number(total)} of {number(challenge.goalMinutes)} active minutes
        </AppText>
        <AppText variant="caption" colour={theme.colours.primary}>
          {describeChallenge(challenge, now)}
        </AppText>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={challenge.title}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
        style={{ height: 12, borderRadius: 6, backgroundColor: theme.colours.border, overflow: 'hidden' }}>
        <View style={{ width: `${share * 100}%`, height: 12, borderRadius: 6, backgroundColor: theme.colours.primary }} />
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
