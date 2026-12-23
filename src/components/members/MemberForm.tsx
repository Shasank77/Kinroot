import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, ChoiceChips, ColourPicker, TextField } from '@/components/ui';
import { validateDraft, type DraftErrors, type MemberDraft } from '@/domain/memberInput';
import { MEMBER_KINDS, type MemberKind } from '@/domain/members';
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
      <TextField
        label="Birthday (optional)"
        value={draft.birthday}
        onChangeText={(birthday) => update({ birthday })}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        error={errors.birthday}
        hint="Birthdays get a reminder a week ahead."
      />
      <View style={{ gap: theme.spacing.sm }}>
        {serverError ? (
          <AppText variant="caption" colour={theme.colours.danger}>
            {serverError}
          </AppText>
        ) : null}
        <Button
          label={submitLabel}
          loading={busy}
          onPress={() => {
            const found = validateDraft(draft);
            setErrors(found);
            if (Object.keys(found).length === 0) onSubmit({ ...draft, name: draft.name.trim(), birthday: draft.birthday.trim() });
          }}
        />
      </View>
    </Card>
  );
}
