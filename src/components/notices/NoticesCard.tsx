import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { CardTitle, AppText, Button, Card } from '@/components/ui';
import { useMarkNoticesRead, useNotices } from '@/data/hooks';
import { askToNotify, notifyStatus, type NotifyStatus } from '@/lib/notifications';
import { registerForPush } from '@/lib/push';
import { useTheme } from '@/theme';

/** More than this would push the day's plans off a phone's screen. */
const SHOWN = 4;

/** Unread notifications, such as being given a task. Shows nothing when there are none. */
export function NoticesCard() {
  const theme = useTheme();
  const notices = useNotices().data ?? [];
  const markRead = useMarkNoticesRead();
  const [status, setStatus] = useState<NotifyStatus>();

  useEffect(() => {
    notifyStatus().then(setStatus).catch(() => undefined);
  }, []);

  if (notices.length === 0) return null;
  const clear = () => markRead.mutate(notices.map((n) => n.id));
  return (
    <Card style={{ borderColor: theme.colours.primary }}>
      <CardTitle>New for you</CardTitle>
      {notices.slice(0, SHOWN).map((notice) => (
        <View key={notice.id}>
          <AppText>{notice.title}</AppText>
          {notice.body ? <AppText muted>{notice.body}</AppText> : null}
        </View>
      ))}
      {notices.length > SHOWN ? <AppText muted>And {notices.length - SHOWN} more</AppText> : null}
      {status === 'not-asked' ? (
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            const next = await askToNotify();
            setStatus(next);
            if (next === 'allowed') await registerForPush();
          }}
          style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText colour={theme.colours.primary}>Turn on phone notifications</AppText>
        </Pressable>
      ) : null}
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            label="See tasks"
            onPress={() => {
              clear();
              router.push('/family');
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Got it" variant="secondary" onPress={clear} />
        </View>
      </View>
    </Card>
  );
}
