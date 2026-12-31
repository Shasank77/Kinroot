import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, Button, TextField } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { addQuickPick, MAX_QUICK_PICK_LENGTH, MAX_QUICK_PICKS, onListFor, picksToSuggest, type ShoppingItem, type UsualItem } from '@/domain/shopping';
import { showNotice } from '@/lib/notice';
import { useTheme } from '@/theme';

import { PickChip } from './PickChip';

interface QuickPicksProps {
  picks: string[];
  /** The household changed the ones the app starts with. */
  changed: boolean;
  items: ShoppingItem[];
  usuals: UsualItem[];
  onAdd(pick: string): void;
  onRemove(items: ShoppingItem[]): void;
  /** Null goes back to the ones the app starts with. */
  onSave(picks: string[] | null): void;
  /** Shown under the picks, except while editing them. */
  children?: ReactNode;
}

/** Everyday items to put on the shopping list with one tap. Editing them takes one tap each too. */
export function QuickPicks({ picks, changed, items, usuals, onAdd, onRemove, onSave, children }: QuickPicksProps) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm } as const;

  const type = (next: string) => {
    setText(next);
    setError(undefined);
  };
  /** Saves, with a way back to how it was. */
  const saveWithUndo = (next: string[] | null, message: string) => {
    const before = changed ? picks : null;
    onSave(next);
    showNotice(message, { label: 'Undo', onPress: () => onSave(before) });
  };
  const add = () => {
    const result = addQuickPick(picks, text);
    if ('problem' in result) return setError(result.problem);
    saveWithUndo(result.picks, `${result.picks.at(-1)} added to quick picks.`);
    type('');
  };

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText variant="caption" accessibilityRole="header">
          {editing ? 'Your quick picks, tap to remove' : 'Quick picks'}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={editing ? 'Finish editing quick picks' : 'Edit quick picks'}
          onPress={() => {
            setEditing(!editing);
            type('');
          }}
          style={{ minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
          <AppText colour={theme.colours.primary}>{editing ? 'Done' : 'Edit'}</AppText>
        </Pressable>
      </View>
      <View style={chips}>
        {picks.map((pick) => {
          if (editing) {
            return (
              <PickChip
                key={pick}
                label={pick}
                icon="close"
                role="button"
                accessibilityLabel={`Remove ${pick} from quick picks`}
                onPress={() => saveWithUndo(picks.filter((p) => p !== pick), `${pick} removed from quick picks.`)}
              />
            );
          }
          const listed = onListFor(items, pick);
          return (
            <PickChip
              key={pick}
              label={pick}
              icon={listed.length ? 'check' : 'add'}
              role="checkbox"
              on={listed.length > 0}
              accessibilityLabel={`${pick} on the list`}
              // An item still waiting to save can't be taken off yet.
              disabled={listed.some((i) => i.id.startsWith('pending-'))}
              onPress={() => (listed.length ? onRemove(listed) : onAdd(pick))}
            />
          );
        })}
      </View>
      {editing ? (
        <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
          {picks.length >= MAX_QUICK_PICKS ? (
            <AppText muted>You have {MAX_QUICK_PICKS}, which is the most. Remove one to add another.</AppText>
          ) : (
            <>
              <AppText variant="caption">Tap to add</AppText>
              <View style={chips}>
                {picksToSuggest(picks, usuals).map((name) => (
                  <PickChip
                    key={name}
                    label={name}
                    icon="add"
                    role="button"
                    accessibilityLabel={`Add ${name} to quick picks`}
                    onPress={() => saveWithUndo([...picks, name], `${name} added to quick picks.`)}
                  />
                ))}
              </View>
              <TextField
                label="Something else"
                value={text}
                onChangeText={type}
                maxLength={MAX_QUICK_PICK_LENGTH}
                placeholder="Oat milk"
                returnKeyType="done"
                blurOnSubmit={false}
                onSubmitEditing={add}
                error={error}
              />
              {text.trim() ? <Button label="Add quick pick" onPress={add} /> : null}
            </>
          )}
          {changed ? (
            <Button label="Go back to the starting items" variant="secondary" onPress={() => saveWithUndo(null, 'Quick picks are back to the starting items.')} />
          ) : null}
          <AppText variant="caption" muted>
            Everyone who uses this list shares these.
          </AppText>
        </View>
      ) : (
        children
      )}
    </View>
  );
}
