import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Button, Card, Screen, TextField } from '@/components/ui';
import { errorText, useMembers, useMyHousehold, useShoppingActions, useShoppingList } from '@/data/hooks';
import { can } from '@/domain/access';
import { groupForShopping, parseQuickAdd, type ShoppingItem } from '@/domain/shopping';
import { useTheme } from '@/theme';

export default function ShoppingScreen() {
  const theme = useTheme();
  const { list, items, isLoading, error } = useShoppingList();
  const actions = useShoppingActions(list?.id);
  const members = new Map((useMembers().data ?? []).map((m) => [m.id, m]));
  const me = useMyHousehold().data?.me;
  const canEdit = can(me, 'shopping', 'edit');
  const [text, setText] = useState('');
  const grouped = groupForShopping(items ?? []);

  const submit = () => {
    const parsed = parseQuickAdd(text);
    if (!parsed || !list) return;
    // Clear straight away: offline, the item waits to save but already shows in the list.
    actions.add.mutate({ ...parsed, aisle: null });
    setText('');
  };

  const row = (item: ShoppingItem) => {
    const done = !!item.checkedAt;
    const who = item.addedBy ? members.get(item.addedBy) : undefined;
    const saving = item.id.startsWith('pending-');
    return (
      <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done, disabled: saving || !canEdit }}
          disabled={saving || !canEdit}
          accessibilityLabel={`${item.quantity ? `${item.quantity} ` : ''}${item.name}`}
          onPress={() => actions.toggle.mutate({ id: item.id, checked: !done })}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 12,
              borderWidth: 2,
              borderColor: done ? theme.colours.primary : theme.colours.border,
              backgroundColor: done ? theme.colours.primary : 'transparent',
            }}
          />
          <View style={{ flex: 1 }}>
            <AppText muted={done} style={done ? { textDecorationLine: 'line-through' } : undefined}>
              {item.quantity ? `${item.quantity} × ` : ''}
              {item.name}
            </AppText>
            {saving ? (
              <AppText variant="caption" muted>
                Waiting to save
              </AppText>
            ) : who ? (
              <AppText variant="caption" muted>
                Added by {who.name}
              </AppText>
            ) : null}
          </View>
        </Pressable>
        {canEdit && !done && !saving ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.name}`}
            onPress={() => actions.remove.mutate(item.id)}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <AppText muted>✕</AppText>
          </Pressable>
        ) : null}
      </View>
    );
  };

  if (me && !can(me, 'shopping', 'view')) {
    return (
      <Screen>
        <Card>
          <AppText>You don’t have access to the shopping list. The primary account holder can change that in Manage users.</AppText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      {canEdit ? (
        <Card style={{ gap: theme.spacing.sm }}>
          <TextField
            label="Add an item"
            value={text}
            onChangeText={setText}
            placeholder="2 milk"
            returnKeyType="done"
            onSubmitEditing={submit}
            hint="Start with a number for the quantity, for example 6 bananas."
          />
          <Button label="Add" disabled={!text.trim() || !list} loading={actions.add.isPending} onPress={submit} />
          {actions.add.error || actions.toggle.error || error ? (
            <AppText variant="caption" colour={theme.colours.danger}>
              {errorText(actions.add.error ?? actions.toggle.error ?? error)}
            </AppText>
          ) : null}
        </Card>
      ) : error ? (
        <AppText colour={theme.colours.danger}>{errorText(error)}</AppText>
      ) : null}

      {isLoading ? <AppText muted>Loading…</AppText> : null}
      {!isLoading && grouped.toBuy.length === 0 ? <AppText muted>{canEdit ? 'Nothing to buy. Add items above.' : 'Nothing to buy.'}</AppText> : null}
      {grouped.toBuy.map((group) => (
        <Card key={group.aisle}>
          <AppText variant="caption" muted>
            {group.aisle.toUpperCase()}
          </AppText>
          {group.items.map(row)}
        </Card>
      ))}

      {grouped.done.length > 0 ? (
        <Card>
          <AppText variant="caption" muted>
            IN THE TROLLEY ({grouped.done.length})
          </AppText>
          {grouped.done.map(row)}
          {canEdit ? (
            <Button label="Clear ticked items" variant="secondary" loading={actions.clear.isPending} onPress={() => actions.clear.mutate()} />
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
