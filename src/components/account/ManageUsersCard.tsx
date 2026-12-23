import { router } from 'expo-router';

import { AppText, Button, Card } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';
import { can, isPrimaryHolder } from '@/domain/access';
import { useTheme } from '@/theme';

/** Me tab: opens Manage users, or your own permissions if you don't manage people. */
export function ManageUsersCard() {
  const theme = useTheme();
  const mine = useMyHousehold().data;
  if (!mine) return null;
  const primary = isPrimaryHolder(mine.household, mine.me);
  const manages = primary || can(mine.me, 'people', 'edit');
  return (
    <Card style={{ gap: theme.spacing.sm }}>
      <AppText variant="subtitle">{manages ? 'Manage users' : 'Your permissions'}</AppText>
      <AppText muted>
        {primary
          ? 'Invite and remove people, and choose what each person can view and edit.'
          : manages
            ? 'Invite, add and remove people in your household.'
            : 'The primary account holder sets what you can view and edit.'}
      </AppText>
      <Button
        label={manages ? 'Manage users' : 'See what you can do'}
        variant="secondary"
        onPress={() =>
          manages ? router.push('/users') : router.push({ pathname: '/users/[id]', params: { id: mine.me.id } })
        }
      />
    </Card>
  );
}
