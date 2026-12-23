import { View } from 'react-native';

import { AppText, Avatar, Card, Screen } from '@/components/ui';
import { useMembers } from '@/data/hooks';
import { sampleMembers, sampleTimeline } from '@/domain/sample';
import { useTheme } from '@/theme';

const byId = new Map(sampleMembers.map((member) => [member.id, member]));

export default function TodayScreen() {
  const theme = useTheme();
  const members = useMembers().data ?? [];
  return (
    <Screen title="Today" subtitle="Your morning brief and the household's day">
      <Card style={{ backgroundColor: theme.colours.primary, borderColor: theme.colours.primary }}>
        <AppText variant="caption" colour={theme.colours.primaryText}>
          MORNING BRIEF · 6:00 AM
        </AppText>
        <AppText variant="title" colour={theme.colours.primaryText}>
          2 jobs, 3 family tasks and a birthday this week
        </AppText>
        <AppText colour={theme.colours.primaryText}>
          You’re helping Leo at football at 4:30 pm. Mia’s birthday is on Saturday.
        </AppText>
      </Card>

      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        {members.map((member) => (
          <Avatar key={member.id} name={member.name} colour={member.colour} size={36} />
        ))}
      </View>

      <Card>
        <AppText variant="subtitle">Household timeline</AppText>
        {sampleTimeline.map((item) => {
          const who = byId.get(item.who)!;
          const helper = item.helper ? byId.get(item.helper) : undefined;
          return (
            <View
              key={item.time + item.title}
              style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center' }}>
              <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: who.colour }} />
              <AppText variant="caption" muted style={{ width: 64 }}>
                {item.time}
              </AppText>
              <View style={{ flex: 1 }}>
                <AppText>{item.title}</AppText>
                <AppText variant="caption" muted>
                  {who.name}
                  {helper ? ` · ${helper.name} helps` : ''}
                </AppText>
              </View>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
