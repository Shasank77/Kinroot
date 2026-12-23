import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import type { Brief } from '@/domain/brief';
import { formatTime } from '@/domain/time';
import { useTheme } from '@/theme';

interface BriefCardProps {
  title: string;
  brief: Brief | undefined;
  enabled: boolean;
  briefTime: string;
  /** True when the brief is the full Plus one. */
  full: boolean;
}

/** The brief for the day or week picked at the top of the Today tab. */
export function BriefCard({ title, brief, enabled, briefTime, full }: BriefCardProps) {
  const theme = useTheme();
  const on = theme.colours.primaryText;
  return (
    <Card style={{ backgroundColor: theme.colours.primary, borderColor: theme.colours.primary }}>
      <AppText variant="caption" colour={on}>
        {title}
      </AppText>
      {!brief ? (
        <AppText colour={on}>Getting your brief ready…</AppText>
      ) : (
        <>
          <AppText variant="subtitle" colour={on} accessibilityRole="header">
            {brief.headline}
          </AppText>
          {brief.sections.map((section) => (
            <View key={section.heading} style={{ gap: 2 }}>
              <AppText variant="caption" colour={on}>
                {section.heading}
              </AppText>
              {section.lines.map((line) => (
                <AppText key={line} colour={on}>
                  {line}
                </AppText>
              ))}
            </View>
          ))}
        </>
      )}
      <Pressable accessibilityRole="link" onPress={() => router.push('/me')} style={{ minHeight: 44, justifyContent: 'center' }}>
        <AppText variant="caption" colour={on}>
          {enabled
            ? `Your phone gets the day’s brief at ${formatTime(briefTime)}.${full ? '' : ' Plus adds income, birthdays and shopping.'} Change in Me ›`
            : 'Phone reminders are off. Turn them on in Me ›'}
        </AppText>
      </Pressable>
    </Card>
  );
}
