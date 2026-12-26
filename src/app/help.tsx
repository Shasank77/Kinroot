import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ContactCard } from '@/components/help/ContactCard';
import { AppText, Button, Card, CardTitle, Screen, TextField } from '@/components/ui';
import { useGetStarted } from '@/data/getStarted';
import { useMyHousehold } from '@/data/hooks';
import { HELP_TOPICS, searchHelp, type HelpQuestion } from '@/domain/help';
import { useAuth } from '@/lib/auth';
import { startTour } from '@/lib/tour';
import { useTheme } from '@/theme';

/** Common questions, the quick tour and a contact form. Also open to people who can't sign in. */
export default function HelpScreen() {
  const { session, exploring } = useAuth();
  const [query, setQuery] = useState('');
  const found = query.trim() ? searchHelp(query) : null;
  const { bringBack } = useGetStarted();
  const inHousehold = !!useMyHousehold().data && (!!session || exploring);
  return (
    <Screen sampleNote={false}>
      <TextField label="Search help" value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" placeholder="Shift, invite or reminder" />
      {found ? (
        <>
          <AppText variant="caption" muted aria-live="polite">
            {found.length === 0 ? `Nothing found for “${query.trim()}”. Try another word, or write to us below.` : found.length === 1 ? '1 answer' : `${found.length} answers`}
          </AppText>
          {found.length > 0 ? (
            <Card style={{ gap: 0 }}>
              {found.map((item) => (
                <Question key={item.question} item={item} />
              ))}
            </Card>
          ) : null}
        </>
      ) : null}
      {inHousehold && !found ? (
        <Card>
          <CardTitle>New to Kinroot?</CardTitle>
          <AppText muted>See what each tab is for in under a minute.</AppText>
          <Button
            label="Take the quick tour"
            onPress={() => {
              startTour();
              router.dismissTo('/');
            }}
          />
          {bringBack ? (
            <Button
              label="Show the Get started list again"
              variant="secondary"
              onPress={() => {
                bringBack();
                router.dismissTo('/');
              }}
            />
          ) : null}
        </Card>
      ) : null}
      {(found ? [] : HELP_TOPICS).map((topic) => (
        <Card key={topic.title} style={{ gap: 0 }}>
          <CardTitle>{topic.title}</CardTitle>
          {topic.questions.map((item) => (
            <Question key={item.question} item={item} />
          ))}
        </Card>
      ))}
      <ContactCard />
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
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48, paddingVertical: theme.spacing.sm }}>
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
