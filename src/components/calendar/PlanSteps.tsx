import { useState } from 'react';
import { View } from 'react-native';

import { AppText, CheckBox, Chevron, Reveal } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useTheme } from '@/theme';

/** The steps of one plan on one day. */
export interface PlanStepTicks {
  ticked: Set<string>;
  canTick: boolean;
  onToggle(step: string, done: boolean): void;
}

interface PlanStepsProps extends PlanStepTicks {
  /** The plan's name, for screen readers. */
  title: string;
  steps: string[];
  startsOpen: boolean;
}

/** What to tick off for a plan, inside its card. */
export function PlanSteps({ title, steps, ticked, canTick, onToggle, startsOpen }: PlanStepsProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(startsOpen);
  const progress = ticked.size === steps.length ? 'All done' : `${ticked.size} of ${steps.length} done`;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`Steps for ${title}, ${progress}`}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <AppText variant="caption" colour={theme.colours.softPrimary}>
          Steps · {progress}
        </AppText>
        <Chevron open={open} colour={theme.colours.softPrimary} />
      </Pressable>
      {open ? (
        // On a plain card, so ticked steps stay easy to read.
        <Reveal style={{ marginBottom: theme.spacing.xs, paddingHorizontal: theme.spacing.md, borderRadius: theme.radii.md, backgroundColor: theme.colours.surface }}>
          {steps.map((step) => {
            const on = ticked.has(step);
            return (
              <Pressable
                key={step}
                disabled={!canTick}
                accessibilityRole="checkbox"
                aria-checked={on}
                accessibilityLabel={step}
                onPress={() => onToggle(step, !on)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
                <CheckBox on={on} />
                <AppText muted={on} style={[{ flex: 1 }, on ? { textDecorationLine: 'line-through' } : null]}>
                  {step}
                </AppText>
              </Pressable>
            );
          })}
        </Reveal>
      ) : null}
    </View>
  );
}
