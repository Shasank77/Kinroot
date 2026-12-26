import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, ChoiceChips, ColourPicker, DateField, EmojiPicker, ErrorText, TextField } from '@/components/ui';
import { toDateText } from '@/domain/eventInput';
import { validateDraft, type DraftErrors, type MemberDraft } from '@/domain/memberInput';
import { MEMBER_KINDS, type MemberKind } from '@/domain/members';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useTheme } from '@/theme';

interface MemberFormProps {
  initial: MemberDraft;
  /** Kinds people may choose. Adults cannot be added here: they join by invite. */
  kinds: MemberKind[];
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: MemberDraft): void;
}

export function MemberForm({ initial, kinds, submitLabel, busy, serverError, onSubmit }: MemberFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<MemberDraft>(initial);
  useUnsavedGuard(draft);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<DraftErrors>({});
  const update = (patch: Partial<MemberDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <TextField label="Name" value={draft.name} onChangeText={(name) => update({ name })} error={errors.name} />
      {kinds.length > 1 ? (
        <ChoiceChips
          label="Who is this?"
          value={draft.kind}
          onChange={(kind) => update({ kind })}
          options={MEMBER_KINDS.filter((k) => kinds.includes(k.kind)).map((k) => ({ value: k.kind, label: k.label }))}
        />
      ) : null}
      <ColourPicker value={draft.colour} onChange={(colour) => update({ colour })} />
      <EmojiPicker name={draft.name} colour={draft.colour} value={draft.emoji ?? null} onChange={(emoji) => update({ emoji })} />
      <DateField
        label="Birthday (optional)"
        optional
        max={toDateText(new Date())}
        value={draft.birthday}
        onChange={(birthday) => update({ birthday })}
        error={errors.birthday}
        hint="Birthdays get a reminder a week ahead."
      />
      <View style={{ gap: theme.spacing.sm }}>
        {serverError ? (
          <ErrorText>
            {serverError}
          </ErrorText>
        ) : null}
        <Button
          label={submitLabel}
          loading={busy}
          onPress={() => {
            const found = validateDraft(draft);
            setErrors(found);
            if (Object.keys(found).length === 0) onSubmit({ ...draft, name: draft.name.trim(), birthday: draft.birthday.trim() });
            else revealError();
          }}
        />
      </View>
    </Card>
  );
}
