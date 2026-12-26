import { Platform, Pressable, Switch, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

interface SwitchRowProps {
  label: string;
  /** For screen readers, when the label needs more words. */
  accessibilityLabel?: string;
  /** Small print under the label. */
  hint?: string;
  value: boolean;
  onChange(value: boolean): void;
}

/** The web's own switch is 40 by 20, too small for a thumb. */
const WEB_SIZE = Platform.OS === 'web' ? { width: 56, height: 32 } : undefined;

/** A switch with its name. Tapping the name works too. */
export function SwitchRow({ label, accessibilityLabel = label, hint, value, onChange }: SwitchRowProps) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
      {/* Extra room to tap. Screen readers and the keyboard use the switch itself. */}
      <Pressable accessible={false} tabIndex={-1} onPress={() => onChange(!value)} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
        <AppText>{label}</AppText>
        {hint ? (
          <AppText variant="caption" muted>
            {hint}
          </AppText>
        ) : null}
      </Pressable>
      <Switch
        accessibilityLabel={accessibilityLabel}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: theme.colours.primaryFill, false: theme.colours.outline }}
        style={WEB_SIZE}
      />
    </View>
  );
}
