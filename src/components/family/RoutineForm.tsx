import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, CardTitle, DayChips, ErrorText, MemberChips, StickyFooter, TextField, TimeField } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import type { Member } from '@/data/types';
import type { FormSource } from '@/domain/editing';
import { validateRoutine, type RoutineDraft, type RoutineDraftItem } from '@/domain/family';
import { useDraft } from '@/lib/draft';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useTheme } from '@/theme';

interface RoutineFormProps {
  initial: RoutineDraft;
  /** When the routine was last changed, for one that exists. */
  version?: string;
  members: Member[];
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: RoutineDraft, source: FormSource<RoutineDraft>): void;
}

export function RoutineForm({ initial, version, members, submitLabel, busy, serverError, onSubmit }: RoutineFormProps) {
  const theme = useTheme();
  const { draft, setDraft, source } = useDraft<RoutineDraft>(initial, version);
  useUnsavedGuard(draft, source.values);
  const revealError = useRevealError();
  const [error, setError] = useState<string>();
  const helpers = members.filter((m) => m.kind === 'adult' || m.kind === 'teen');
  const setItem = (index: number, patch: Partial<RoutineDraftItem>) =>
    setDraft((d) => ({ ...d, items: d.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) }));

  return (
    <Card style={{ gap: theme.spacing.lg }}>
      <MemberChips
        label="Whose routine?"
        members={members}
        selected={draft.memberId ? [draft.memberId] : []}
        mode="single"
        onChange={([memberId]) => setDraft((d) => ({ ...d, memberId: memberId ?? '' }))}
      />
      <TextField label="Name" value={draft.name} onChangeText={(name) => setDraft((d) => ({ ...d, name }))} maxLength={80} placeholder="Morning" />
      <DayChips label="Days" value={draft.days} onChange={(days) => setDraft((d) => ({ ...d, days }))} />
      <CardTitle>Steps</CardTitle>
      {draft.items.map((item, index) => (
        <View key={index} style={{ gap: theme.spacing.sm, paddingBottom: theme.spacing.sm, borderBottomWidth: 1, borderColor: theme.colours.border }}>
          <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <View style={{ width: 132 }}>
              <TimeField label="Time" optional value={item.atTime} onChange={(atTime) => setItem(index, { atTime })} />
            </View>
            <View style={{ flex: 1 }}>
              <TextField label={`Step ${index + 1}`} value={item.title} onChangeText={(title) => setItem(index, { title })} maxLength={120} placeholder="Brush teeth" />
            </View>
          </View>
          <MemberChips
            label="Who helps?"
            members={helpers}
            selected={item.helperMemberId ? [item.helperMemberId] : []}
            mode="single"
            onChange={([helperMemberId]) => setItem(index, { helperMemberId: helperMemberId ?? null })}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setDraft((d) => ({ ...d, items: d.items.filter((_, i) => i !== index) }))}
            style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
            <AppText colour={theme.colours.danger}>Remove step</AppText>
          </Pressable>
        </View>
      ))}
      <Button
        label="Add a step"
        variant="secondary"
        onPress={() => setDraft((d) => ({ ...d, items: [...d.items, { atTime: '', title: '', helperMemberId: null }] }))}
      />
      <StickyFooter>
        {error || serverError ? <ErrorText>{error ?? serverError}</ErrorText> : null}
        <Button
          label={submitLabel}
          loading={busy}
          onPress={() => {
            const problem = !draft.memberId ? 'Pick whose routine this is.' : validateRoutine(draft.name, draft.days, draft.items);
            setError(problem);
            if (!problem) onSubmit(draft, source);
            else revealError();
          }}
        />
      </StickyFooter>
    </Card>
  );
}
