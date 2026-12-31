import { useRef, useState, type ComponentRef } from 'react';
import { View, type TextInput } from 'react-native';

import { AppText, Button, SymbolView, TextField } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { MAX_STEP_LENGTH, MAX_STEPS } from '@/domain/eventInput';
import { useTheme } from '@/theme';

interface StepsFieldProps {
  steps: string[];
  onChange(steps: string[]): void;
}

/** Steps to tick off for an event or activity. Empty ones are left out when it's saved. */
export function StepsField({ steps, onChange }: StepsFieldProps) {
  const theme = useTheme();
  const last = useRef<ComponentRef<typeof TextInput>>(null);
  // A step that was just added gets the cursor. The ones a saved plan opens with don't.
  const [added, setAdded] = useState(false);
  const add = () => {
    // One empty step at a time.
    if (steps.length && !steps[steps.length - 1].trim()) return last.current?.focus();
    if (steps.length >= MAX_STEPS) return;
    setAdded(true);
    onChange([...steps, '']);
  };
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View>
        <AppText variant="caption">Steps to tick off (optional)</AppText>
        <AppText variant="caption" muted>
          Such as bag, lunch and shoes. If the plan repeats, they start fresh each time.
        </AppText>
      </View>
      {steps.map((step, index) => (
        <View key={index} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing.xs }}>
          <View style={{ flex: 1 }}>
            <TextField
              ref={index === steps.length - 1 ? last : undefined}
              label={`Step ${index + 1}`}
              value={step}
              autoFocus={added && index === steps.length - 1}
              maxLength={MAX_STEP_LENGTH}
              onChangeText={(text) => onChange(steps.map((s, i) => (i === index ? text : s)))}
              submitBehavior="submit"
              onSubmitEditing={add}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove step ${index + 1}${step.trim() ? `, ${step.trim()}` : ''}`}
            onPress={() => {
              setAdded(false);
              onChange(steps.filter((_, i) => i !== index));
            }}
            style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={theme.colours.textMuted} size={22} />
          </Pressable>
        </View>
      ))}
      {steps.length < MAX_STEPS ? <Button label="Add a step" variant="secondary" onPress={add} /> : null}
    </View>
  );
}
