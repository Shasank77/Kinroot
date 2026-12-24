import { Stack } from 'expo-router';
import type { ReactNode } from 'react';

import { AppText, Card, Screen } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';
import { can, type PermissionArea, type PermissionLevel } from '@/domain/access';

/** Says why a page can't be used, instead of a form that would only fail when saved. */
export function NoAccess({ title, text, fixed }: { title?: string; text: string; /** True when permissions can't change it. */ fixed?: boolean }) {
  return (
    <Screen>
      {title ? <Stack.Screen options={{ title }} /> : null}
      <Card>
        <AppText>{text}</AppText>
        {fixed ? null : (
          <AppText variant="caption" muted>
            The primary account holder can change this in Manage users.
          </AppText>
        )}
      </Card>
    </Screen>
  );
}

interface NeedsAccessProps {
  area: PermissionArea;
  level?: PermissionLevel;
  adultsOnly?: boolean;
  /** What the page is for, as in "add to the calendar". */
  to: string;
  children: ReactNode;
}

/** Shows an add page only to people who can add. A link or a saved address can open it for anyone. */
export function NeedsAccess({ area, level = 'edit', adultsOnly, to, children }: NeedsAccessProps) {
  const { data, isPending } = useMyHousehold();
  if (isPending) {
    return (
      <Screen>
        <AppText muted>Loading…</AppText>
      </Screen>
    );
  }
  if (adultsOnly && data?.me.kind !== 'adult') return <NoAccess fixed text="Work is for adults in the household." />;
  return can(data?.me, area, level) ? children : <NoAccess text={`You don’t have access to ${to}.`} />;
}
