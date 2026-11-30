import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { addDays, differenceInCalendarDays, format, parse, isValid, startOfDay, subDays } from 'date-fns';
import { ChevronDown } from 'lucide-react';
import type { TimeFormat } from '../../types/session';
import { combineDateAndTime, formatTime, toDateInputValue } from '../../utils/dateFormatting';
import { FormError } from './Fields';

const ITEM_HEIGHT = 44;
const VISIBLE_ITEMS = 5;
const EDGE_PADDING = (ITEM_HEIGHT * (VISIBLE_ITEMS - 1)) / 2;
/** How far back the date wheel goes when the selected date isn't older than that. */
const DAYS_BACK = 365;

interface WheelOption {
  value: string;
  label: string;
  /** Longer name for screen readers, e.g. "Sunday 29 November 2026". */
  spoken?: string;
}

interface WheelProps {
  label: string;
  options: WheelOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/**
 * One scrollable column of a clock-style picker. The centred item is the value:
 * scroll or flick to change it, tap an item to jump to it, or use the arrow keys.
 */
function Wheel({ label, options, value, onChange, className = '' }: WheelProps) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ options, value, onChange });
  latest.current = { options, value, onChange };

  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  // Keep the selected item centred. The first positioning is instant.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const top = index * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - top) > 1) {
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      if (mounted.current && !reduceMotion && typeof el.scrollTo === 'function') {
        el.scrollTo({ top, behavior: 'smooth' });
      } else {
        el.scrollTop = top;
      }
    }
    mounted.current = true;
  }, [index]);

  // A wheel inside a sheet that is still hidden can't scroll yet, so centre it
  // again as soon as it gets a size.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const { options: opts, value: current } = latest.current;
      const i = Math.max(
        0,
        opts.findIndex((o) => o.value === current),
      );
      if (el.clientHeight > 0 && el.scrollTop === 0 && i > 0) el.scrollTop = i * ITEM_HEIGHT;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  // When scrolling settles, the item under the centre band becomes the value.
  const handleScroll = () => {
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const { options: opts, value: current, onChange: change } = latest.current;
      const i = Math.min(opts.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)));
      const next = opts[i];
      if (next && next.value !== current) change(next.value);
    }, 120);
  };

  const select = (i: number) => {
    const next = options[Math.min(options.length - 1, Math.max(0, i))];
    if (next && next.value !== value) onChange(next.value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      PageDown: index + VISIBLE_ITEMS,
      PageUp: index - VISIBLE_ITEMS,
      Home: 0,
      End: options.length - 1,
    };
    const target = steps[e.key];
    if (target === undefined) return;
    e.preventDefault();
    select(target);
  };

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      aria-activedescendant={`${id}-${index}`}
      tabIndex={0}
      onScroll={handleScroll}
      onKeyDown={handleKeyDown}
      className={`wheel relative snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-md ${className}`}
      style={{ height: ITEM_HEIGHT * VISIBLE_ITEMS, paddingBlock: EDGE_PADDING }}
    >
      {options.map((o, i) => {
        const selected = i === index;
        return (
          <div
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={selected}
            aria-label={o.spoken}
            data-value={o.value}
            onClick={() => select(i)}
            className={`flex cursor-pointer snap-center items-center justify-center whitespace-nowrap font-mono tabular-nums select-none ${
              selected ? 'text-mono-lg font-semibold text-on-primary-container' : 'text-mono-md text-on-surface-variant'
            }`}
            style={{ height: ITEM_HEIGHT }}
          >
            {o.label}
          </div>
        );
      })}
    </div>
  );
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const MINUTES: WheelOption[] = Array.from({ length: 60 }, (_, i) => ({ value: pad2(i), label: pad2(i) }));
const HOURS_24: WheelOption[] = Array.from({ length: 24 }, (_, i) => ({ value: pad2(i), label: pad2(i) }));
const HOURS_12: WheelOption[] = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
const PERIODS: WheelOption[] = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
];

function parseDateValue(value: string): Date | null {
  const d = parse(value, 'yyyy-MM-dd', new Date());
  return isValid(d) ? d : null;
}

/** Day options from about a year back (or the selected day, if older) up to the latest allowed day. */
function buildDateOptions(selected: string, max: string | undefined, todayKey: string): WheelOption[] {
  const today = parseDateValue(todayKey) ?? startOfDay(new Date());
  const selectedDay = parseDateValue(selected);
  let last = (max ? parseDateValue(max) : null) ?? today;
  let first = subDays(today, DAYS_BACK);
  if (selectedDay && selectedDay > last) last = selectedDay;
  if (selectedDay && selectedDay < first) first = selectedDay;

  const count = differenceInCalendarDays(last, first) + 1;
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(first, i);
    const offset = differenceInCalendarDays(day, today);
    const sameYear = day.getFullYear() === today.getFullYear();
    const label =
      offset === 0 ? 'Today' : offset === -1 ? 'Yesterday' : format(day, sameYear ? 'EEE d MMM' : 'd MMM yyyy');
    return { value: toDateInputValue(day), label, spoken: format(day, 'EEEE d MMMM yyyy') };
  });
}

interface DateTimeFieldsProps {
  /** e.g. "Start" → wheels named "Start date", "Start hour", "Start minute". */
  label: string;
  /** Local date as "yyyy-MM-dd". */
  date: string;
  /** Local time as "HH:mm". */
  time: string;
  onDateChange: (v: string) => void;
  onTimeChange: (v: string) => void;
  timeFormat: TimeFormat;
  error?: string | null;
  /** Latest selectable day as "yyyy-MM-dd". Defaults to today. */
  max?: string;
  /** Controlled open state, so a form can keep only one picker open. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Date and time picker styled like a phone clock app: a summary row that
 * expands into scroll wheels for the day, hour, minute and AM/PM.
 */
export function DateTimeFields({
  label,
  date,
  time,
  onDateChange,
  onTimeChange,
  timeFormat,
  error,
  max,
  open: controlledOpen,
  onOpenChange,
}: DateTimeFieldsProps) {
  const id = useId();
  const errId = `${id}-err`;
  const panelId = `${id}-panel`;
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const toggle = () => {
    setOwnOpen(!open);
    onOpenChange?.(!open);
  };

  const todayKey = toDateInputValue(new Date());
  const dateOptions = useMemo(() => buildDateOptions(date, max, todayKey), [date, max, todayKey]);

  const [hourText = '00', minuteText = '00'] = time.split(':');
  const hour24 = Math.min(23, Math.max(0, Number(hourText) || 0));
  const minute = pad2(Math.min(59, Math.max(0, Number(minuteText) || 0)));
  const period = hour24 < 12 ? 'AM' : 'PM';
  const hour12 = hour24 % 12 || 12;
  const is24Hour = timeFormat === '24-hour';

  const setHour12 = (h: number, p: string) => onTimeChange(`${pad2((h % 12) + (p === 'PM' ? 12 : 0))}:${minute}`);

  const selected = combineDateAndTime(date, time);
  const summary = selected ? `${format(selected, 'EEE, d MMM yyyy')} · ${formatTime(selected, timeFormat)}` : 'Not set';

  return (
    <div role="group" aria-label={`${label} date and time`} className="flex flex-col gap-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-describedby={error ? errId : undefined}
        aria-label={`${label} date and time, ${summary}`}
        onClick={toggle}
        className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-md border px-3 text-left ${
          error ? 'border-error bg-error-container/30' : 'border-outline-variant bg-surface-low'
        }`}
      >
        <span className={`text-label-md ${error ? 'text-error' : 'text-on-surface-variant'}`}>{label}</span>
        <span className="flex items-center gap-1">
          <span className={`font-mono text-mono-md tabular-nums ${open ? 'text-primary' : 'text-on-surface'}`}>
            {summary}
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={`shrink-0 text-on-surface-variant ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {open && (
        <div id={panelId} className="relative rounded-md border border-outline-variant bg-surface-low px-2">
          {/* Centre band marking the selected row. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2 rounded-md bg-primary-container dark:bg-primary-container/50"
            style={{ top: EDGE_PADDING, height: ITEM_HEIGHT }}
          />
          <div className="wheel-fade relative flex items-stretch gap-1">
            <Wheel
              label={`${label} date`}
              options={dateOptions}
              value={date}
              onChange={onDateChange}
              className="min-w-0 flex-[2.2]"
            />
            {is24Hour ? (
              <Wheel
                label={`${label} hour`}
                options={HOURS_24}
                value={pad2(hour24)}
                onChange={(v) => onTimeChange(`${v}:${minute}`)}
                className="flex-1"
              />
            ) : (
              <Wheel
                label={`${label} hour`}
                options={HOURS_12}
                value={String(hour12)}
                onChange={(v) => setHour12(Number(v), period)}
                className="flex-1"
              />
            )}
            <Wheel
              label={`${label} minute`}
              options={MINUTES}
              value={minute}
              onChange={(v) => onTimeChange(`${pad2(hour24)}:${v}`)}
              className="flex-1"
            />
            {!is24Hour && (
              <Wheel
                label={`${label} AM or PM`}
                options={PERIODS}
                value={period}
                onChange={(v) => setHour12(hour12, v)}
                className="flex-1"
              />
            )}
          </div>
        </div>
      )}

      {error && <FormError id={errId}>{error}</FormError>}
    </div>
  );
}
