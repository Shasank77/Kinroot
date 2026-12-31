import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform } from 'react-native';

import { parseDate, toDateText } from '@/domain/eventInput';
import { formatTime, parseTime } from '@/domain/time';
import { formatLongDate } from '@/domain/timeline';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { FieldFrame, type DateFieldProps, type TimeFieldProps } from './FieldFrame';
import { Pressable } from './Press';

/** Picks a date with the phone's own date picker. */
export function DateField({ value, onChange, max, ...frame }: DateFieldProps) {
  const picked = parseDate(value);
  return (
    <PickerField
      {...frame}
      mode="date"
      text={picked ? formatLongDate(picked) : ''}
      placeholder="Pick a date"
      start={picked ?? new Date()}
      max={max ? (parseDate(max) ?? undefined) : undefined}
      onPick={(date) => onChange(toDateText(date))}
      onClear={() => onChange('')}
    />
  );
}

/** Picks a time with the phone's own time picker. */
export function TimeField({ value, onChange, ...frame }: TimeFieldProps) {
  const time = parseTime(value);
  const start = new Date();
  const [hours, minutes] = (time ?? '09:00').split(':').map(Number);
  start.setHours(hours, minutes, 0, 0);
  return (
    <PickerField
      {...frame}
      mode="time"
      text={time ? formatTime(time) : ''}
      placeholder="Pick a time"
      start={start}
      onPick={(date) => onChange(`${pad(date.getHours())}:${pad(date.getMinutes())}`)}
      onClear={() => onChange('')}
    />
  );
}

interface PickerFieldProps {
  mode: 'date' | 'time';
  label: string;
  /** What is picked, in words. Empty when nothing is. */
  text: string;
  placeholder: string;
  /** Where the picker opens. */
  start: Date;
  max?: Date;
  optional?: boolean;
  error?: string;
  hint?: string;
  onPick(date: Date): void;
  onClear(): void;
}

function PickerField({ mode, label, text, placeholder, start, max, optional, error, hint, onPick, onClear }: PickerFieldProps) {
  const theme = useTheme();
  // Android opens a dialog; the iPhone picker opens under the field.
  const [open, setOpen] = useState(false);
  const press = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ mode, value: start, maximumDate: max, onValueChange: (_, date) => onPick(date) });
      return;
    }
    // The picker shows a value straight away, so take it as picked.
    if (!open && !text) onPick(start);
    setOpen(!open);
  };
  return (
    <FieldFrame
      label={label}
      error={error}
      hint={hint}
      onClear={
        optional && text
          ? () => {
              setOpen(false);
              onClear();
            }
          : undefined
      }>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text || 'not set'}`}
        aria-expanded={Platform.OS === 'ios' ? open : undefined}
        onPress={press}
        style={{
          minHeight: 48,
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: error ? theme.colours.danger : open ? theme.colours.primary : theme.colours.outline,
          borderRadius: theme.radii.md,
          paddingHorizontal: theme.spacing.md,
          backgroundColor: theme.colours.surface,
        }}>
        <AppText muted={!text}>{text || placeholder}</AppText>
      </Pressable>
      {open ? (
        <DateTimePicker
          mode={mode}
          display={mode === 'date' ? 'inline' : 'spinner'}
          value={start}
          maximumDate={max}
          themeVariant={theme.scheme}
          accentColor={theme.colours.primary}
          onValueChange={(_, date) => {
            onPick(date);
            if (mode === 'date') setOpen(false);
          }}
        />
      ) : null}
    </FieldFrame>
  );
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
