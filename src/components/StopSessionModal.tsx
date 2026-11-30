import { useState } from 'react';
import { Power } from 'lucide-react';
import type { ACSession, TimeFormat } from '../types/session';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { SummaryRow, TextField } from './ui/Fields';
import { DateTimeFields } from './ui/DateTimePicker';
import { OverlapWarningDialog } from './OverlapWarningDialog';
import { combineDateAndTime, formatDateTime, toDateInputValue, toTimeInputValue } from '../utils/dateFormatting';
import { formatHoursMinutes, msBetween } from '../utils/duration';
import { NOTE_MAX_LENGTH, validateEnd, validateNote } from '../utils/validation';

interface StopSessionModalProps {
  open: boolean;
  session: ACSession | null;
  timeFormat: TimeFormat;
  onClose: () => void;
  onSubmit: (end: Date, note: string) => void;
  findOverlaps: (start: Date, end: Date, excludeId?: string) => ACSession[];
}

export function StopSessionModal(props: StopSessionModalProps) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="Stop AC" description="Confirm or correct when the AC was turned off.">
      {props.open && props.session && <StopSessionForm {...props} session={props.session} />}
    </Sheet>
  );
}

function StopSessionForm({
  session,
  timeFormat,
  onClose,
  onSubmit,
  findOverlaps,
}: StopSessionModalProps & { session: ACSession }) {
  const [opened] = useState(() => new Date());
  const [date, setDate] = useState(() => toDateInputValue(opened));
  const [time, setTime] = useState(() => toTimeInputValue(opened));
  const [touched, setTouched] = useState(false);
  const [note, setNote] = useState(session.note);
  const [overlaps, setOverlaps] = useState<ACSession[] | null>(null);
  const [pendingEnd, setPendingEnd] = useState<Date | null>(null);

  const start = new Date(session.startTime);
  // Untouched means "stop now" with full precision, not the minute-rounded input value.
  const end = touched ? combineDateAndTime(date, time) : new Date();
  const endError = validateEnd(start, end, new Date());
  const showEndError = touched ? endError : null;
  const noteError = validateNote(note);

  const handleSubmit = () => {
    const now = new Date();
    const endAt = touched ? combineDateAndTime(date, time) : now;
    if (validateEnd(start, endAt, now) || noteError || !endAt) {
      setTouched(true);
      return;
    }
    const found = findOverlaps(start, endAt, session.id);
    if (found.length > 0) {
      setPendingEnd(endAt);
      setOverlaps(found);
      return;
    }
    onSubmit(endAt, note);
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
      <dl className="flex flex-col gap-1 rounded-md bg-surface-low p-4 dark:bg-surface-high">
        <SummaryRow label="Started" value={formatDateTime(start, timeFormat)} />
        <SummaryRow label="Duration" value={end && !endError ? formatHoursMinutes(msBetween(start, end)) : '—'} />
      </dl>

      <DateTimeFields
        label="End"
        date={date}
        time={time}
        onDateChange={(v) => {
          setDate(v);
          setTouched(true);
        }}
        onTimeChange={(v) => {
          setTime(v);
          setTouched(true);
        }}
        error={showEndError}
        max={toDateInputValue(new Date())}
        timeFormat={timeFormat}
      />

      <TextField
        label="Optional note"
        placeholder="e.g., Bedroom cooling"
        value={note}
        maxLength={NOTE_MAX_LENGTH}
        onChange={(e) => setNote(e.target.value)}
        error={noteError}
      />

      <div className="grid grid-cols-1 gap-2 pt-1">
        <Button type="submit" variant="destructive" icon={<Power size={20} aria-hidden="true" />}>
          Stop AC
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Keep Running
        </Button>
      </div>

      <OverlapWarningDialog
        overlaps={overlaps}
        timeFormat={timeFormat}
        onCancel={() => {
          setOverlaps(null);
          setPendingEnd(null);
        }}
        onConfirm={() => {
          setOverlaps(null);
          if (pendingEnd) onSubmit(pendingEnd, note);
        }}
      />
    </form>
  );
}
