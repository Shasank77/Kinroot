import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { View, type TextInput } from 'react-native';

import { LoadState } from '@/components/LoadState';
import { PickChip } from '@/components/shopping/PickChip';
import { QuantityButtons } from '@/components/shopping/QuantityButtons';
import { QuickPicks } from '@/components/shopping/QuickPicks';
import { AppText, Avatar, Button, Card, CheckBox, CrossOutText, ErrorText, ICONS, Picture, Screen, SymbolView, TextField } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { errorText, useMembers, useMyHousehold, useShoppingActions, useShoppingList, useUsualItems } from '@/data/hooks';
import { can } from '@/domain/access';
import { countOf, DEFAULT_QUICK_PICKS, findOnList, groupForShopping, parseQuickAddList, pickedItem, planQuickAdds, usualsToOffer, type ShoppingItem } from '@/domain/shopping';
import { showNotice } from '@/lib/notice';
import { useJustTicked } from '@/lib/useJustTicked';
import { useTheme } from '@/theme';

export default function ShoppingScreen() {
  const theme = useTheme();
  const shopping = useShoppingList();
  const { list, data: items } = shopping;
  const actions = useShoppingActions(list?.id);
  const members = new Map((useMembers().data ?? []).map((m) => [m.id, m]));
  const me = useMyHousehold().data?.me;
  const canEdit = can(me, 'shopping', 'edit');
  const [text, setText] = useState('');
  const all = items ?? [];
  const justTicked = useJustTicked(items?.filter((i) => i.checkedAt).map((i) => i.id));
  // What was just ticked stays where it is until its tick has been drawn, then goes in the trolley.
  const grouped = groupForShopping(all.map((i) => (justTicked.has(i.id) ? { ...i, checkedAt: null } : i)));
  const picks = list?.quickPicks ?? DEFAULT_QUICK_PICKS;
  const usuals = useUsualItems();
  const offered = items && canEdit ? usualsToOffer(usuals ?? [], items, picks) : [];

  const box = useRef<ComponentRef<typeof TextInput>>(null);
  // Opened from the plus button, so it's ready to type in.
  const { add: adding } = useLocalSearchParams<{ add?: string }>();
  /** Asking whether to raise the number, because the item is already on the list. */
  const [asking, setAsking] = useState(false);
  const typed = parseQuickAddList(text);
  // An item still waiting to save can't be changed yet.
  const saved = (items ?? []).filter((i) => !i.id.startsWith('pending-'));
  const match = typed.length === 1 ? findOnList(saved, typed[0]) : null;
  const already = asking ? match : null;

  const problem = actions.add.error ?? actions.setQuantity.error ?? actions.toggle.error ?? actions.remove.error ?? actions.setQuickPicks.error;

  const change = (next: string) => {
    setText(next);
    setAsking(false);
  };
  const clear = () => {
    change('');
    box.current?.focus();
  };
  const submit = () => {
    if (!typed.length || !list) return;
    if (typed.length > 1) addSeveral();
    else if (match) setAsking(true);
    else add();
  };
  const add = () => {
    if (!typed.length || !list) return;
    // Clear straight away: offline, the item waits to save but already shows in the list.
    actions.add.mutate(typed.map((item) => ({ ...item, aisle: null })));
    clear();
  };
  const addSeveral = () => {
    const { add: fresh, raise } = planQuickAdds(saved, typed);
    if (fresh.length) actions.add.mutate(fresh.map((item) => ({ ...item, aisle: null })));
    for (const { item, total } of raise) actions.setQuantity.mutate({ id: item.id, quantity: total });
    const already = raise.length ? ` Already on the list, now with a higher number: ${raise.map((r) => `${r.item.name} (${r.total})`).join(', ')}.` : '';
    showNotice(`${fresh.length ? `${fresh.length} added.` : ''}${already}`.trim());
    clear();
  };

  const remove = (...gone: ShoppingItem[]) => {
    gone.forEach((item) => actions.remove.mutate(item.id));
    showNotice(`${gone[0].name} removed.`, {
      label: 'Undo',
      onPress: () => actions.add.mutate(gone.map(({ name, quantity, aisle }) => ({ name, quantity, aisle }))),
    });
  };

  const row = (item: ShoppingItem) => {
    const done = !!item.checkedAt || justTicked.has(item.id);
    const who = item.addedBy ? members.get(item.addedBy) : undefined;
    const saving = item.id.startsWith('pending-');
    const count = canEdit && !done && !saving ? countOf(item) : null;
    return (
      <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={done}
          disabled={saving || !canEdit}
          accessibilityLabel={`${item.quantity ? `${item.quantity} ` : ''}${item.name}${who && !saving ? `, added by ${who.name}` : ''}`}
          onPress={() => actions.toggle.mutate({ id: item.id, checked: !done })}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
          <CheckBox on={done} round />
          <View style={{ flex: 1 }}>
            <CrossOutText done={done}>
              {item.quantity && item.quantity !== '1' && count === null ? `${item.quantity} × ` : ''}
              {item.name}
            </CrossOutText>
            {saving ? (
              <AppText variant="caption" muted>
                Waiting to save
              </AppText>
            ) : null}
          </View>
          {who ? <Avatar name={who.name} colour={who.colour} emoji={who.emoji} size={24} /> : null}
        </Pressable>
        {count !== null ? (
          <QuantityButtons
            name={item.name}
            count={count}
            onChange={(next) => actions.setQuantity.mutate({ id: item.id, quantity: String(next) })}
            onRemove={() => remove(item)}
          />
        ) : canEdit && !done && !saving ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.name}`}
            onPress={() => remove(item)}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <SymbolView name={ICONS.close} tintColor={theme.colours.textMuted} size={20} />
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
    <Screen refreshes>
      {canEdit ? (
        <Card style={{ gap: theme.spacing.sm }}>
          <TextField
            label="Add items"
            maxLength={500}
            value={text}
            onChangeText={change}
            ref={box}
            autoFocus={!!adding}
            blurOnSubmit={false}
            placeholder="2 milk, eggs, bread"
            returnKeyType="done"
            onSubmitEditing={submit}
            hint="Put a comma between items, and a number first for how many, such as 6 bananas."
          />
          {already ? (
            <>
              <AppText role="alert">
                {already.item.name} is already on the list ({already.item.quantity ?? 1}).
              </AppText>
              <Button
                label={`Make it ${already.total}`}
                onPress={() => {
                  actions.setQuantity.mutate({ id: already.item.id, quantity: already.total });
                  clear();
                }}
              />
              <Button label="Add it separately" variant="secondary" onPress={add} />
            </>
          ) : (
            <Button label={typed.length > 1 ? `Add ${typed.length} items` : 'Add'} disabled={!typed.length || !list} onPress={submit} />
          )}
          {problem ? <ErrorText>{errorText(problem)}</ErrorText> : null}
          {items && list ? (
            <QuickPicks
              picks={picks}
              changed={!!list.quickPicks}
              items={items}
              usuals={usuals ?? []}
              onAdd={(pick) => actions.add.mutate([{ ...pickedItem(pick), aisle: null }])}
              onRemove={(listed) => remove(...listed)}
              onSave={(next) => actions.setQuickPicks.mutate(next)}>
              {offered.length > 0 && !text ? (
                <View style={{ gap: theme.spacing.xs }}>
                  <AppText variant="caption">You often buy</AppText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
                    {offered.map((usual) => (
                      <PickChip
                        key={usual.name}
                        label={usual.name}
                        icon="add"
                        role="button"
                        accessibilityLabel={`Add ${usual.name}`}
                        disabled={!list}
                        onPress={() => actions.add.mutate([{ name: usual.name, quantity: null, aisle: null }])}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </QuickPicks>
          ) : null}
        </Card>
      ) : null}

      <LoadState of={[shopping]} />
      {items && grouped.toBuy.length === 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Picture name="basket" />
          <AppText muted style={{ textAlign: 'center' }}>
            {canEdit ? 'Nothing to buy. Add items above.' : 'Nothing to buy.'}
          </AppText>
        </View>
      ) : null}
      {grouped.toBuy.length > 0 ? (
        <Card>
          {grouped.toBuy.map((group) => (
            <View key={group.aisle}>
              <AppText variant="caption" muted accessibilityRole="header">
                {group.aisle}
              </AppText>
              {group.items.map(row)}
            </View>
          ))}
        </Card>
      ) : null}

      {grouped.done.length > 0 ? (
        <Card>
          <AppText variant="caption" muted>
            In the trolley ({grouped.done.length})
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
