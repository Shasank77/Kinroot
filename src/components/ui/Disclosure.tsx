import { Pressable } from './Press';
import { SymbolView } from './SymbolView';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Reveal } from './Reveal';

interface DisclosureProps {
  label: string;
  /** What is inside, so nothing that matters is out of sight while it's closed. */
  summary?: string;
  startsOpen?: boolean;
  /** Keeps it open, such as when something inside needs fixing. */
  forceOpen?: boolean;
  children: ReactNode;
}

/** A line that opens to show the rest. */
export function Disclosure({ label, summary, startsOpen = false, forceOpen = false, children }: DisclosureProps) {
  const theme = useTheme();
  const [wanted, setWanted] = useState(startsOpen);
  const open = wanted || forceOpen;
  return (
    <View style={{ gap: theme.spacing.md }}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={summary && !open ? `${label}. ${summary}` : label}
        onPress={() => setWanted(!open)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
        <View style={{ flex: 1 }}>
          <AppText colour={theme.colours.primary}>{label}</AppText>
          {summary && !open ? (
            <AppText variant="caption" muted>
              {summary}
            </AppText>
          ) : null}
        </View>
        <Chevron open={open} />
      </Pressable>
      {open ? <Reveal style={{ gap: theme.spacing.md }}>{children}</Reveal> : null}
    </View>
  );
}

/** Points down when there is more to open, and up when it can close. */
export function Chevron({ open, colour }: { open: boolean; colour?: string }) {
  const theme = useTheme();
  return (
    <SymbolView
      name={open ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
      tintColor={colour ?? theme.colours.primary}
      size={20}
    />
  );
}
