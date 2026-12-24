import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { shortenBrief, type Brief } from '@/domain/brief';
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
  const [open, setOpen] = useState(false);
  const short = brief ? shortenBrief(brief) : null;
  return (
    <Card style={{ backgroundColor: theme.colours.primaryFill, borderColor: theme.colours.primaryFill }}>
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
          {(open || !short ? brief.sections : short.sections).map((section) => (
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
          {short?.hidden ? (
            <Pressable
              accessibilityRole="button"
              aria-expanded={open}
              onPress={() => setOpen(!open)}
              style={{ minHeight: 44, justifyContent: 'center' }}>
              <AppText variant="subtitle" colour={on}>
                {open ? 'Show less' : `Show all (${short.hidden} more)`}
              </AppText>
            </Pressable>
          ) : null}
        </>
      )}
      {open || !short?.hidden ? (
        <Pressable accessibilityRole="link" onPress={() => router.push('/me')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="caption" colour={on}>
            {enabled
              ? `Your phone gets the day’s brief at ${formatTime(briefTime)}.${full ? '' : ' Plus adds income, birthdays and shopping.'} Change in Me ›`
              : 'Phone reminders are off. Turn them on in Me ›'}
          </AppText>
        </Pressable>
      ) : null}
    </Card>
  );
}
