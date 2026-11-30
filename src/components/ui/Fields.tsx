import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

const inputBase =
  'min-h-11 w-full rounded-md border px-3 text-on-surface bg-surface-low placeholder:text-outline focus:border-primary focus:outline-none focus-visible:ring-1 focus-visible:ring-primary';

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  error?: string | null;
  mono?: boolean;
}

export function TextField({ label, error, mono, className = '', ...rest }: TextFieldProps) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className={`text-label-md ${error ? 'text-error' : 'text-on-surface-variant'}`}>
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        className={`${inputBase} ${mono ? 'font-mono text-mono-md tabular-nums' : 'text-body-md'} ${
          error ? 'border-error bg-error-container/30' : 'border-outline-variant'
        }`}
        {...rest}
      />
      {error && (
        <span id={errId} className="text-label-md text-error">
          {error}
        </span>
      )}
    </div>
  );
}

interface DateTimeFieldsProps {
  /** e.g. "Start" → labels "Start date" / "Start time" */
  label: string;
  date: string;
  time: string;
  onDateChange: (v: string) => void;
  onTimeChange: (v: string) => void;
  error?: string | null;
  max?: string;
}

/** Paired native date + time inputs (best keyboards/pickers on mobile). */
export function DateTimeFields({ label, date, time, onDateChange, onTimeChange, error, max }: DateTimeFieldsProps) {
  const id = useId();
  const errId = `${id}-err`;
  const cls = `${inputBase} font-mono text-mono-md tabular-nums ${
    error ? 'border-error bg-error-container/30' : 'border-outline-variant'
  }`;
  const labelCls = `text-label-md ${error ? 'text-error' : 'text-on-surface-variant'}`;
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-d`} className={labelCls}>
            {label} date
          </label>
          <input
            id={`${id}-d`}
            type="date"
            required
            value={date}
            max={max}
            onChange={(e) => onDateChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errId : undefined}
            className={cls}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-t`} className={labelCls}>
            {label} time
          </label>
          <input
            id={`${id}-t`}
            type="time"
            required
            value={time}
            onChange={(e) => onTimeChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errId : undefined}
            className={cls}
          />
        </div>
      </div>
      {error && <FormError id={errId}>{error}</FormError>}
    </fieldset>
  );
}

export function FormError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <div
      id={id}
      role="alert"
      className="mt-1 flex items-center gap-2 rounded-md bg-error-container px-4 py-2 text-body-md text-on-error-container"
    >
      <AlertCircle size={18} aria-hidden="true" className="shrink-0" />
      <span>{children}</span>
    </div>
  );
}

/** Read-only summary row, e.g. "Scheduled stop … 1 Dec 2026, 4:00 AM". */
export function SummaryRow({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className={`text-label-md ${emphasis ? 'text-on-secondary-container font-semibold' : 'text-on-surface-variant'}`}>
        {label}
      </dt>
      <dd className={`font-mono text-mono-md tabular-nums ${emphasis ? 'text-on-secondary-container' : 'text-on-surface'}`}>
        {value}
      </dd>
    </div>
  );
}
