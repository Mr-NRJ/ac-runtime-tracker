import { useState, type ReactNode } from 'react';
import { addMinutes } from 'date-fns';
import { Power, Timer } from 'lucide-react';
import type { ACSession, TimeFormat } from '../types/session';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { FormError, SummaryRow, TextField } from './ui/Fields';
import { DateTimeFields } from './ui/DateTimePicker';
import { InfoTooltip } from './ui/InfoTooltip';
import { OverlapWarningDialog } from './OverlapWarningDialog';
import { SCHEDULE_LIMITATION_TEXT } from './CurrentStatusCard';
import { combineDateAndTime, formatDateTime, toDateInputValue, toTimeInputValue } from '../utils/dateFormatting';
import { formatPlannedDuration, msBetween } from '../utils/duration';
import { parseScheduleMinutes, validateStart } from '../utils/validation';

export const QUICK_TIMERS = [30, 60, 120, 240, 360, 480] as const;

interface StartSessionModalProps {
  open: boolean;
  /** When set, edits this active session instead of starting a new one. */
  editing: ACSession | null;
  timeFormat: TimeFormat;
  onClose: () => void;
  onSubmit: (start: Date, scheduledEnd: Date | null) => void;
  findOverlaps: (start: Date, end: Date, excludeId?: string) => ACSession[];
}

export function StartSessionModal(props: StartSessionModalProps) {
  const { open, editing, onClose } = props;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Session' : 'Start AC'}
      description={editing ? 'Correct the start time or change the stop timer.' : 'Choose manual stop or set a stop timer.'}
    >
      {open && <StartSessionForm {...props} />}
    </Sheet>
  );
}

function StartSessionForm({ editing, timeFormat, onClose, onSubmit, findOverlaps }: StartSessionModalProps) {
  const [initial] = useState(() => (editing ? new Date(editing.startTime) : new Date()));
  const [date, setDate] = useState(() => toDateInputValue(initial));
  const [time, setTime] = useState(() => toTimeInputValue(initial));
  const [touched, setTouched] = useState(false);

  const initialMinutes = editing?.scheduledEndTime
    ? Math.round(msBetween(editing.startTime, editing.scheduledEndTime) / 60_000)
    : 60;
  const [mode, setMode] = useState<'manual' | 'timer'>(editing?.scheduledEndTime ? 'timer' : 'manual');
  const [hours, setHours] = useState(String(Math.floor(initialMinutes / 60)));
  const [minutes, setMinutes] = useState(String(initialMinutes % 60));
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [overlaps, setOverlaps] = useState<ACSession[] | null>(null);
  const [pending, setPending] = useState<{ start: Date; end: Date | null } | null>(null);

  // Untouched fields mean "now" (or the original start when editing) with full
  // second precision, rather than the minute-rounded input value.
  const start = touched ? combineDateAndTime(date, time) : editing ? initial : null;
  const schedule = parseScheduleMinutes(hours, minutes);
  const previewStart = start ?? new Date();
  const scheduledEnd = mode === 'timer' && schedule.ok ? addMinutes(previewStart, schedule.minutes) : null;

  const selectedQuick = schedule.ok ? schedule.minutes : null;
  const startError = touched ? validateStart(start, new Date()) : null;

  const submitLabel = editing ? 'Save Changes' : mode === 'timer' ? 'Start Timer' : 'Start AC';

  const handleSubmit = () => {
    const now = new Date();
    const startAt = touched ? combineDateAndTime(date, time) : editing ? initial : now;
    const err = validateStart(startAt, now);
    if (err || !startAt) {
      setTouched(true);
      setSubmitError(err);
      return;
    }
    let end: Date | null = null;
    if (mode === 'timer') {
      if (!schedule.ok) {
        setSubmitError(schedule.error);
        return;
      }
      end = addMinutes(startAt, schedule.minutes);
      if (end.getTime() <= now.getTime()) {
        setSubmitError('Scheduled stop must be in the future. Choose a later start or a longer timer.');
        return;
      }
    }
    setSubmitError(null);
    const found = findOverlaps(startAt, now, editing?.id);
    if (found.length > 0) {
      setPending({ start: startAt, end });
      setOverlaps(found);
      return;
    }
    onSubmit(startAt, end);
  };

  const setQuick = (mins: number) => {
    setHours(String(Math.floor(mins / 60)));
    setMinutes(String(mins % 60));
    setSubmitError(null);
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
        error={startError}
        max={toDateInputValue(new Date())}
        timeFormat={timeFormat}
      />

      <fieldset>
        <legend className="mb-1 text-label-md text-on-surface-variant">How should this session end?</legend>
        <div className="grid grid-cols-2 gap-2">
          <ModeOption
            checked={mode === 'manual'}
            onChange={() => setMode('manual')}
            icon={<Power size={18} aria-hidden="true" />}
            title="Stop manually"
            hint="Run until you tap Stop"
          />
          <ModeOption
            checked={mode === 'timer'}
            onChange={() => setMode('timer')}
            icon={<Timer size={18} aria-hidden="true" />}
            title="Set a stop timer"
            hint="Auto-stop at set time"
          />
        </div>
      </fieldset>

      {mode === 'timer' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <span id="quick-timer-label" className="text-label-md text-on-surface-variant">
              Quick timer
            </span>
            <div className="grid grid-cols-3 gap-1" role="group" aria-labelledby="quick-timer-label">
              {QUICK_TIMERS.map((m) => {
                const selected = selectedQuick === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setQuick(m)}
                    className={`min-h-11 rounded-md text-label-lg ${
                      selected
                        ? 'border-2 border-primary bg-primary-container text-on-primary-container'
                        : 'border border-outline-variant bg-surface-low dark:bg-surface-high'
                    }`}
                  >
                    {formatPlannedDuration(m)}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <TextField
              label="Custom hours"
              type="number"
              inputMode="numeric"
              min={0}
              max={24}
              mono
              value={hours}
              onChange={(e) => setHours(e.target.value)}
            />
            <TextField
              label="Custom minutes"
              type="number"
              inputMode="numeric"
              min={0}
              max={59}
              mono
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </div>
          {!schedule.ok && <FormError>{schedule.error}</FormError>}

          <dl className="flex flex-col gap-1 rounded-md border border-secondary/30 bg-secondary-container/60 p-4 dark:bg-secondary-container/40">
            <SummaryRow label="Start" value={formatDateTime(previewStart, timeFormat)} />
            <SummaryRow label="Duration" value={schedule.ok ? formatPlannedDuration(schedule.minutes) : '—'} />
            <div className="flex items-center justify-between gap-2 border-t border-secondary/20 pt-1">
              <dt className="flex items-center gap-1 text-label-md font-semibold text-on-secondary-container">
                Scheduled stop
                <InfoTooltip label="How scheduled stop works">{SCHEDULE_LIMITATION_TEXT}</InfoTooltip>
              </dt>
              <dd className="font-mono text-mono-md text-on-secondary-container tabular-nums" data-testid="scheduled-preview">
                {scheduledEnd ? formatDateTime(scheduledEnd, timeFormat) : '—'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {submitError && <FormError>{submitError}</FormError>}

      <div className="grid grid-cols-1 gap-2 pt-1">
        <Button type="submit" icon={mode === 'timer' ? <Timer size={20} aria-hidden="true" /> : <Power size={20} aria-hidden="true" />}>
          {submitLabel}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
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
          if (pending) onSubmit(pending.start, pending.end);
        }}
      />
    </form>
  );
}

function ModeOption({
  checked,
  onChange,
  icon,
  title,
  hint,
}: {
  checked: boolean;
  onChange: () => void;
  icon: ReactNode;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer flex-col gap-1 rounded-md p-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
        checked
          ? 'border-2 border-primary bg-primary-container text-on-primary-container'
          : 'border border-outline-variant bg-surface-low'
      }`}
    >
      <input type="radio" name="end-mode" className="sr-only" checked={checked} onChange={onChange} />
      <span className="flex items-center gap-1 text-title-md">
        <span className={checked ? 'text-primary' : 'text-on-surface-variant'}>{icon}</span>
        {title}
      </span>
      <span className={`text-label-md ${checked ? '' : 'text-on-surface-variant'}`}>{hint}</span>
    </label>
  );
}
