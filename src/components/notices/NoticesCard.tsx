import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { CardTitle, AppText, Button, Card, SymbolView } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useMarkNoticesRead, useNotices } from '@/data/hooks';
import type { Notice } from '@/domain/tasks';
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
  const openTask = (notice: Notice) => {
    markRead.mutate([notice.id]);
    router.push({ pathname: '/task/[id]', params: { id: notice.taskId! } });
  };
  const only = notices.length === 1 && notices[0].taskId ? notices[0] : null;
  return (
    <Card style={{ borderColor: theme.colours.primary }}>
      <CardTitle icon="notice">New for you</CardTitle>
      {notices.slice(0, SHOWN).map((notice) => {
        const words = (
          <View style={{ flex: 1 }}>
            <AppText>{notice.title}</AppText>
            {notice.body ? <AppText muted>{notice.body}</AppText> : null}
          </View>
        );
        return notice.taskId ? (
          <Pressable
            key={notice.id}
            accessibilityRole="button"
            accessibilityHint="Opens the task"
            onPress={() => openTask(notice)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, minHeight: 44 }}>
            {words}
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={theme.colours.textMuted} size={20} />
          </Pressable>
        ) : (
          <View key={notice.id} style={{ flexDirection: 'row' }}>
            {words}
          </View>
        );
      })}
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
            label={only ? 'See the task' : 'See tasks'}
            onPress={() => {
              if (only) return openTask(only);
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
