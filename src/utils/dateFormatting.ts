import { format, isValid, parse } from 'date-fns';
import type { TimeFormat } from '../types/session';

// All formatting uses date-fns against local Date objects, so output follows the
// browser's timezone without hardcoding one.

const timePattern = (tf: TimeFormat) => (tf === '24-hour' ? 'HH:mm' : 'h:mm a');

/** "30 Nov 2026, 10:00 PM" */
export function formatDateTime(value: Date | string, tf: TimeFormat): string {
  const d = toDate(value);
  return format(d, `d MMM yyyy, ${timePattern(tf)}`);
}

/** "30 Nov 2026" */
export function formatDate(value: Date | string): string {
  return format(toDate(value), 'd MMM yyyy');
}

/** "10:00 PM" or "22:00" */
export function formatTime(value: Date | string, tf: TimeFormat): string {
  return format(toDate(value), timePattern(tf));
}

/** Header clock with seconds: "30 Nov 2026, 10:00:05 PM" */
export function formatClock(value: Date, tf: TimeFormat): string {
  const t = tf === '24-hour' ? 'HH:mm:ss' : 'h:mm:ss a';
  return format(value, `d MMM yyyy, ${t}`);
}

/** Value for <input type="date"> in local time. */
export function toDateInputValue(value: Date | string): string {
  return format(toDate(value), 'yyyy-MM-dd');
}

/** Value for <input type="time"> in local time. */
export function toTimeInputValue(value: Date | string): string {
  return format(toDate(value), 'HH:mm');
}

/**
 * Combine local date ("yyyy-MM-dd") and time ("HH:mm") input values into a Date.
 * Returns null when either part is missing or invalid.
 */
export function combineDateAndTime(date: string, time: string): Date | null {
  if (!date || !time) return null;
  const parsed = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());
  return isValid(parsed) ? parsed : null;
}

function toDate(value: Date | string): Date {
  return typeof value === 'string' ? new Date(value) : value;
}
