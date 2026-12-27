import { router } from 'expo-router';

import { longDate, usePlanStatus } from '@/components/plans/usePlanStatus';
import { Card, CardTitle, Columns, LinkRow, Screen } from '@/components/ui';
import { useMoney, useMyHousehold } from '@/data/hooks';
import { can, isPrimaryHolder } from '@/domain/access';
import { COUNTRIES } from '@/domain/moneySettings';
import { PLANS } from '@/domain/plans';
import { formatTime } from '@/domain/time';
import { APPEARANCE_LABELS, useAppearance } from '@/lib/appearance';
import { useAuth } from '@/lib/auth';

/** Everything about the person and their settings, one line each. */
export default function MeScreen() {
  const { session, sampleMode } = useAuth();
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const { country, currency } = useMoney();
  const plan = usePlanStatus();
  const appearance = useAppearance();
  const manages = !!mine && (isPrimaryHolder(mine.household, mine.me) || can(mine.me, 'people', 'edit'));

  return (
    <Screen columns title="Me" subtitle={mine ? `${mine.me.name}, ${mine.household.name}` : undefined}>
      <Columns
        parts={[
          {
            key: 'day',
            node: me ? (
              <Card style={{ gap: 0 }}>
                <CardTitle>Your day</CardTitle>
                <LinkRow
                  icon={{ ios: 'sun.max', android: 'wb_sunny', web: 'wb_sunny' }}
                  title="Morning brief"
                  detail={
                    me.briefEnabled
                      ? `${formatTime(me.briefTime)}${me.eveningBriefTime ? `, and ${formatTime(me.eveningBriefTime)} for tomorrow` : ''}`
                      : 'Phone reminders off'
                  }
                  onPress={() => router.push('/settings/brief')}
                />
                <LinkRow
                  icon={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
                  title="Activity reminders"
                  detail={me.remindersEnabled ? 'On' : 'Off'}
                  onPress={() => router.push('/settings/reminders')}
                />
                <LinkRow
                  icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
                  title="Phone calendars"
                  onPress={() => router.push('/settings/calendars')}
                />
                <LinkRow
                  icon={{ ios: 'globe', android: 'public', web: 'public' }}
                  title="Location and currency"
                  detail={`${COUNTRIES.find((c) => c.code === country)?.label ?? 'Somewhere else'}, ${currency}`}
                  onPress={() => router.push('/settings/location')}
                />
                <LinkRow
                  icon={{ ios: 'circle.lefthalf.filled', android: 'contrast', web: 'contrast' }}
                  title="Light or dark"
                  detail={APPEARANCE_LABELS[appearance]}
                  onPress={() => router.push('/settings/appearance')}
                />
              </Card>
            ) : null,
          },
          {
            key: 'household',
            side: true,
            node: mine ? (
              <Card style={{ gap: 0 }}>
                <CardTitle>Your household</CardTitle>
                <LinkRow
                  icon={{ ios: 'person.3', android: 'groups', web: 'groups' }}
                  title={manages ? 'Manage users' : 'What you can see and do'}
                  detail={manages ? 'Invite people and set their access' : 'Set by the primary account holder'}
                  onPress={() => (manages ? router.push('/users') : router.push({ pathname: '/users/[id]', params: { id: mine.me.id } }))}
                />
                <LinkRow
                  icon={{ ios: 'creditcard', android: 'credit_card', web: 'credit_card' }}
                  title="Your plan"
                  detail={
                    plan.ready
                      ? `${PLANS[plan.plan].name}${plan.note ? `, ${plan.note}` : ''}${plan.offerUntil ? `. Everything is free until ${longDate(plan.offerUntil)}` : ''}`
                      : ' ' // Keeps the line's place, so the page doesn't jump when it loads.
                  }
                  onPress={() => router.push('/plans')}
                />
              </Card>
            ) : null,
          },
          {
            key: 'help',
            side: true,
            node: (
              <Card style={{ gap: 0 }}>
                <CardTitle>Help and account</CardTitle>
                <LinkRow
                  icon={{ ios: 'questionmark.circle', android: 'help', web: 'help' }}
                  title="Help"
                  detail="Answers, and a quick tour of the app"
                  onPress={() => router.push('/help')}
                />
                <LinkRow
                  icon={{ ios: 'hand.raised', android: 'policy', web: 'policy' }}
                  title="Privacy and contact"
                  onPress={() => router.push('/settings/about')}
                />
                {me ? (
                  <LinkRow
                    icon={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
                    title="Your details"
                    detail="Name, emoji, colour and birthday"
                    onPress={() => router.push({ pathname: '/member/[id]', params: { id: me.id } })}
                  />
                ) : null}
                <LinkRow
                  icon={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
                  title="Sign-in and account"
                  detail={sampleMode ? 'Sample mode, sign in' : `${session?.user.email ?? 'Sign out'}`}
                  onPress={() => router.push('/settings/account')}
                />
              </Card>
            ),
          },
        ]}
      />
    </Screen>
  );
}
