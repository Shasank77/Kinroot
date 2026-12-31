import { useState } from 'react';
import { View } from 'react-native';

import { TIME_COLUMN } from '@/components/calendar/TimeRangeFields';
import { AppText, Button, ChoiceChips, ErrorText, TimeField } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { endsNextDay } from '@/domain/eventInput';
import type { RegularShiftDraft, RegularShiftErrors } from '@/domain/regularShifts';
import {
  describeCycle,
  MAX_CYCLE,
  MIN_CYCLE,
  nextRosterDay,
  ROSTER_DAY_LABELS,
  ROSTER_PRESETS,
  ROSTER_SHIFT_LABELS,
  shiftsIn,
  type RosterDay,
  type RosterShift,
  type ShiftTimes,
} from '@/domain/rosters';
import { useTheme } from '@/theme';

import { PatternKey, PatternPicture } from './PatternPicture';
import { RosterSquare } from './RosterSquare';

interface RosterFieldsProps {
  draft: RegularShiftDraft;
  errors: RegularShiftErrors;
  onChange(patch: Partial<RegularShiftDraft>): void;
}

const OWN = 'own';

/** The pattern of a rotating roster and the times of its shifts. */
export function RosterFields({ draft, errors, onChange }: RosterFieldsProps) {
  const theme = useTheme();
  const { cycle, times } = draft;
  const [own, setOwn] = useState(cycle !== '' && !ROSTER_PRESETS.some((p) => p.cycle === cycle));
  const kinds = shiftsIn(cycle);
  const setTimes = (kind: RosterShift, patch: Partial<ShiftTimes>) => onChange({ times: { ...times, [kind]: { ...times[kind], ...patch } } });
  return (
    <>
      <ChoiceChips
        label="Pattern"
        value={own ? OWN : cycle || null}
        onChange={(value) => {
          setOwn(value === OWN);
          onChange({ cycle: value === OWN ? cycle || 'DDDDOOOO' : value });
        }}
        options={[...ROSTER_PRESETS.map((p) => ({ value: p.cycle, label: p.label, picture: <PatternPicture cycle={p.cycle} /> })), { value: OWN, label: 'Make your own' }]}
      />
      <PatternKey />
      {own ? (
        <View style={{ gap: theme.spacing.sm }}>
          <AppText variant="caption" muted>
            {`${describeCycle(cycle)}. Tap a day to change it: off, day, afternoon or night shift.`}
          </AppText>
          <PatternDays cycle={cycle} onChange={(next) => onChange({ cycle: next })} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
            <Button label="Add a day" variant="secondary" disabled={cycle.length >= MAX_CYCLE} onPress={() => onChange({ cycle: `${cycle}O` })} />
            <Button label="Remove last day" variant="secondary" disabled={cycle.length <= MIN_CYCLE} onPress={() => onChange({ cycle: cycle.slice(0, -1) })} />
          </View>
        </View>
      ) : null}
      {errors.cycle ? <ErrorText>{errors.cycle}</ErrorText> : null}
      {kinds.map((kind) => {
        const name = kinds.length === 1 ? null : ROSTER_SHIFT_LABELS[kind];
        return (
          <View key={kind} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
            <View style={TIME_COLUMN}>
              <TimeField label={name ? `${name} starts` : 'Starts'} value={times[kind].start} onChange={(start) => setTimes(kind, { start })} />
            </View>
            <View style={TIME_COLUMN}>
              <TimeField
                label={name ? `${name} ends` : 'Ends'}
                value={times[kind].end}
                onChange={(end) => setTimes(kind, { end })}
                hint={endsNextDay(times[kind].start, times[kind].end) ? 'Ends the next day.' : undefined}
              />
            </View>
          </View>
        );
      })}
      {errors.times ? <ErrorText>{errors.times}</ErrorText> : null}
    </>
  );
}

/** Every day of the pattern in rows of seven. */
function PatternDays({ cycle, onChange }: { cycle: string; onChange(cycle: string): void }) {
  const theme = useTheme();
  const days = [...cycle] as RosterDay[];
  const rows = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => i * 7);
  return (
    <View style={{ gap: theme.spacing.xs }}>
      {rows.map((first) => (
        <View key={first} style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
          {Array.from({ length: 7 }, (_, i) => first + i).map((i) => {
            const day = days[i];
            if (!day) return <View key={i} style={{ flex: 1 }} />;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Day ${i + 1}, ${day === 'O' ? 'off' : ROSTER_SHIFT_LABELS[day].toLowerCase()}`}
                accessibilityHint="Changes the shift"
                onPress={() => onChange(cycle.slice(0, i) + nextRosterDay(day) + cycle.slice(i + 1))}
                style={{ flex: 1 }}>
                <RosterSquare day={day} number={i + 1} label={ROSTER_DAY_LABELS[day]} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
