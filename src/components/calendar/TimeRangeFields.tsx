import { useRef } from 'react';
import { View } from 'react-native';

import { TimeField } from '@/components/ui';
import { endsNextDay, moveEnd } from '@/domain/eventInput';
import { parseTime } from '@/domain/time';
import { useTheme } from '@/theme';

interface TimeRangeFieldsProps {
  startTime: string;
  endTime: string;
  errors: { startTime?: string; endTime?: string };
  onChange(patch: { startTime?: string; endTime?: string }): void;
}

/** Wide enough for 12:30 pm and the clock button. On the narrowest phones the end goes below the start. */
export const TIME_COLUMN = { flexGrow: 1, flexBasis: 132 } as const;

/** Start and end times side by side. Moving the start moves the end too, so the plan stays as long as it was. */
export function TimeRangeFields({ startTime, endTime, errors, onChange }: TimeRangeFieldsProps) {
  const theme = useTheme();
  // A browser's time field is empty while someone retypes it, so remember the last full time.
  const lastStart = useRef(startTime);

  const changeStart = (next: string) => {
    if (parseTime(startTime)) lastStart.current = startTime;
    onChange({ startTime: next, endTime: moveEnd(lastStart.current, next, endTime) });
  };

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
      <View style={TIME_COLUMN}>
        <TimeField label="Starts" value={startTime} onChange={changeStart} error={errors.startTime} />
      </View>
      <View style={TIME_COLUMN}>
        <TimeField
          label="Ends (optional)"
          optional
          value={endTime}
          onChange={(next) => onChange({ endTime: next })}
          error={errors.endTime}
          hint={endsNextDay(startTime, endTime) ? 'Ends the next day.' : undefined}
        />
      </View>
    </View>
  );
}
