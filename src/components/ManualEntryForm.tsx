import { useState } from 'react';
import { subHours } from 'date-fns';
import type { ACSession, CompletedSession, TimeFormat } from '../types/session';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { FormError, TextField } from './ui/Fields';
import { DateTimeFields } from './ui/DateTimePicker';
import { OverlapWarningDialog } from './OverlapWarningDialog';
import { toDateInputValue, toTimeInputValue } from '../utils/dateFormatting';
import { formatHoursMinutes, msBetween } from '../utils/duration';
import { MESSAGES, NOTE_MAX_LENGTH, validateSessionRange } from '../utils/validation';

interface ManualEntryFormProps {
  open: boolean;
  /** When set, edits this completed session; otherwise adds a manual entry. */
  editing: CompletedSession | null;
  timeFormat: TimeFormat;
  onClose: () => void;
  onSubmit: (start: Date, end: Date, note: string) => void;
  findOverlaps: (start: Date, end: Date, excludeId?: string) => ACSession[];
}

export function ManualEntryForm(props: ManualEntryFormProps) {
  return (
    <Sheet
      open={props.open}
      onClose={props.onClose}
      title={props.editing ? 'Edit Entry' : 'Add Manual Entry'}
      description={props.editing ? 'Correct the times or note for this session.' : 'Log a past AC session.'}
    >
      {props.open && <ManualEntryFields {...props} />}
    </Sheet>
  );
}

function ManualEntryFields({ editing, timeFormat, onClose, onSubmit, findOverlaps }: ManualEntryFormProps) {
  const [defaults] = useState(() => {
    if (editing) return { start: new Date(editing.startTime), end: new Date(editing.endTime) };
    const end = new Date();
    return { start: subHours(end, 1), end };
  });
  const [startDate, setStartDate] = useState(() => toDateInputValue(defaults.start));
  const [startTime, setStartTime] = useState(() => toTimeInputValue(defaults.start));
  const [endDate, setEndDate] = useState(() => toDateInputValue(defaults.end));
  const [endTime, setEndTime] = useState(() => toTimeInputValue(defaults.end));
  const [note, setNote] = useState(editing?.note ?? '');
  const [submitted, setSubmitted] = useState(false);
  // Only one picker is open at a time, so the sheet stays short.
  const [openPicker, setOpenPicker] = useState<'start' | 'end' | null>(editing ? null : 'start');
  const [overlaps, setOverlaps] = useState<ACSession[] | null>(null);
  const [pending, setPending] = useState<{ start: Date; end: Date } | null>(null);

  const result = validateSessionRange({ startDate, startTime, endDate, endTime, note }, new Date());
  const errors = result.ok ? {} : result.errors;
  // Problems with entered values show immediately (as in the design); "required"
  // messages for empty fields wait until a save attempt.
  const isRequiredMsg = (m?: string) => m === MESSAGES.startRequired || m === MESSAGES.endRequired;
  const show = (field: keyof typeof errors) =>
    submitted || !isRequiredMsg(errors[field]) ? errors[field] : undefined;
  const hasLiveError = (['start', 'end', 'note'] as const).some((f) => errors[f] && !isRequiredMsg(errors[f]));

  const handleSubmit = () => {
    setSubmitted(true);
    if (!result.ok) return;
    const found = findOverlaps(result.start, result.end, editing?.id);
    if (found.length > 0) {
      setPending({ start: result.start, end: result.end });
      setOverlaps(found);
      return;
    }
    onSubmit(result.start, result.end, note);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        handleSubmit();
      }}
    >
      <DateTimeFields
        label="Start"
        date={startDate}
        time={startTime}
        onDateChange={setStartDate}
        onTimeChange={setStartTime}
        error={show('start')}
        max={toDateInputValue(new Date())}
        timeFormat={timeFormat}
        open={openPicker === 'start'}
        onOpenChange={(o) => setOpenPicker(o ? 'start' : null)}
      />
      <DateTimeFields
        label="End"
        date={endDate}
        time={endTime}
        onDateChange={setEndDate}
        onTimeChange={setEndTime}
        error={show('end')}
        max={toDateInputValue(new Date())}
        timeFormat={timeFormat}
        open={openPicker === 'end'}
        onOpenChange={(o) => setOpenPicker(o ? 'end' : null)}
      />

      <div className="flex items-center justify-between rounded-md bg-primary-container/60 px-4 py-2 dark:bg-primary-container/40">
        <span className="text-label-md text-on-primary-container">Calculated duration</span>
        <output className="font-mono text-mono-md text-on-primary-container tabular-nums" data-testid="duration-preview">
          {result.ok ? formatHoursMinutes(msBetween(result.start, result.end)) : '—'}
        </output>
      </div>

      <TextField
        label="Optional note"
        placeholder="e.g., Afternoon living room cooling"
        value={note}
        maxLength={NOTE_MAX_LENGTH}
        onChange={(e) => setNote(e.target.value)}
        error={show('note')}
      />

      {submitted && !result.ok && <FormError>Please fix the highlighted fields.</FormError>}

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="ghost" className="px-4" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={hasLiveError}>
          Save Entry
        </Button>
      </div>

      <OverlapWarningDialog
        overlaps={overlaps}
        timeFormat={timeFormat}
        onCancel={() => {
          setOverlaps(null);
          setPending(null);
        }}
        onConfirm={() => {
          setOverlaps(null);
          if (pending) onSubmit(pending.start, pending.end, note);
        }}
      />
    </form>
  );
}
