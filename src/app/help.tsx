import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';
import { HELP_TOPICS, type HelpQuestion } from '@/domain/help';
import { useAuth } from '@/lib/auth';
import { SUPPORT_EMAIL } from '@/lib/links';
import { startTour } from '@/lib/tour';
import { useTheme } from '@/theme';

/** Common questions, and the quick tour. Also open to people who can't sign in. */
export default function HelpScreen() {
  const { session, exploring } = useAuth();
  const inHousehold = !!useMyHousehold().data && (!!session || exploring);
  return (
    <Screen sampleNote={false}>
      {inHousehold ? (
        <Card>
          <AppText variant="subtitle" accessibilityRole="header">
            New to Kinroot?
          </AppText>
          <AppText muted>See what each tab is for in under a minute.</AppText>
          <Button
            label="Take the quick tour"
            onPress={() => {
              startTour();
              router.dismissTo('/');
            }}
          />
        </Card>
      ) : null}
      {HELP_TOPICS.map((topic) => (
        <Card key={topic.title} style={{ gap: 0 }}>
          <AppText variant="subtitle" accessibilityRole="header">
            {topic.title}
          </AppText>
          {topic.questions.map((item) => (
            <Question key={item.question} item={item} />
          ))}
        </Card>
      ))}
      <Card>
        <AppText variant="subtitle" accessibilityRole="header">
          Still stuck?
        </AppText>
        <AppText selectable>Email us at {SUPPORT_EMAIL}.</AppText>
      </Card>
    </Screen>
  );
}

function Question({ item }: { item: HelpQuestion }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48, paddingVertical: theme.spacing.xs }}>
        <AppText style={{ flex: 1 }}>{item.question}</AppText>
        <AppText variant="title" colour={theme.colours.primary} aria-hidden>
          {open ? '−' : '+'}
        </AppText>
      </Pressable>
      {open ? (
        <AppText muted style={{ paddingBottom: theme.spacing.md }}>
          {item.answer}
        </AppText>
      ) : null}
    </View>
  );
}
