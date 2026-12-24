import { useId, useImperativeHandle, useRef, type ComponentRef, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useErrorSpot } from '@/lib/revealError';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { ErrorText } from './ErrorText';

/** Ties a field to the message under it. React Native's types leave these web attributes out. */
function describedBy(id: string | undefined, invalid: boolean): object {
  return { 'aria-describedby': id, 'aria-invalid': invalid };
}

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function TextField({ label, error, hint, style, ref, ...rest }: TextFieldProps) {
  const theme = useTheme();
  const noteId = useId();
  const frame = useRef<ComponentRef<typeof View>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useImperativeHandle(ref, () => input.current!);
  useErrorSpot(frame, !!error, () => input.current?.focus());
  const note = error ?? hint;
  return (
    <View ref={frame} style={{ gap: theme.spacing.xs }}>
      <AppText variant="caption">{label}</AppText>
      <TextInput
        ref={input}
        accessibilityLabel={label}
        accessibilityHint={note}
        {...describedBy(note ? noteId : undefined, !!error)}
        placeholderTextColor={theme.colours.placeholder}
        style={[
          theme.type.body,
          {
            minHeight: 48,
            borderWidth: 1,
            borderColor: error ? theme.colours.danger : theme.colours.outline,
            borderRadius: theme.radii.md,
            paddingHorizontal: theme.spacing.md,
            color: theme.colours.text,
            backgroundColor: theme.colours.surface,
          },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <ErrorText nativeID={noteId}>
          {error}
        </ErrorText>
      ) : hint ? (
        <AppText nativeID={noteId} variant="caption" muted>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
