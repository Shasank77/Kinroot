import { useId, useRef, type RefObject } from 'react';

import { parseDate } from '@/domain/eventInput';
import { parseTime } from '@/domain/time';
import { formatLongDate } from '@/domain/timeline';
import { useTheme } from '@/theme';

import { FieldFrame, type DateFieldProps, type TimeFieldProps } from './FieldFrame';

/** The browser's own date field: type it in the local order, or pick from its calendar. */
export function DateField({ value, onChange, max, optional, ...frame }: DateFieldProps) {
  const noteId = useId();
  const input = useRef<HTMLInputElement>(null);
  const picked = parseDate(value);
  return (
    <FieldFrame
      {...frame}
      noteId={noteId}
      focus={() => input.current?.focus()}
      detail={picked ? formatLongDate(picked) : undefined}
      onClear={optional && value ? () => onChange('') : undefined}>
      {/* Half-typed years such as 0002 stay as they are, or the field would empty itself mid-typing. */}
      <BrowserField ref={input} type="date" label={frame.label} error={frame.error} noteId={frame.error || frame.hint ? noteId : undefined} value={value} max={max ?? '9999-12-31'} onChange={onChange} />
    </FieldFrame>
  );
}

/** The browser's own time field. */
export function TimeField({ value, onChange, optional, ...frame }: TimeFieldProps) {
  const noteId = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <FieldFrame {...frame} noteId={noteId} focus={() => input.current?.focus()} onClear={optional && value ? () => onChange('') : undefined}>
      <BrowserField ref={input} type="time" label={frame.label} error={frame.error} noteId={frame.error || frame.hint ? noteId : undefined} value={parseTime(value) ?? ''} onChange={onChange} />
    </FieldFrame>
  );
}

interface BrowserFieldProps {
  ref: RefObject<HTMLInputElement | null>;
  type: 'date' | 'time';
  label: string;
  value: string;
  max?: string;
  error?: string;
  noteId?: string;
  onChange(value: string): void;
}

function BrowserField({ ref, type, label, value, max, error, noteId, onChange }: BrowserFieldProps) {
  const theme = useTheme();
  return (
    <input
      ref={ref}
      type={type}
      aria-label={label}
      aria-describedby={noteId}
      aria-invalid={!!error}
      value={value}
      max={max}
      onChange={(event) => onChange(event.target.value)}
      style={{
        ...theme.type.body,
        lineHeight: `${theme.type.body.lineHeight}px`,
        boxSizing: 'border-box',
        width: '100%',
        minWidth: 0,
        minHeight: 48,
        margin: 0,
        padding: `0 ${theme.spacing.md}px`,
        border: `1px solid ${error ? theme.colours.danger : theme.colours.outline}`,
        borderRadius: theme.radii.md,
        color: theme.colours.text,
        backgroundColor: theme.colours.surface,
        colorScheme: theme.scheme,
      }}
    />
  );
}
