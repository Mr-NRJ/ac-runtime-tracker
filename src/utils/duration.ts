export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;

/** Whole milliseconds between two instants (never negative). */
export function msBetween(start: Date | string, end: Date | string): number {
  const s = typeof start === 'string' ? Date.parse(start) : start.getTime();
  const e = typeof end === 'string' ? Date.parse(end) : end.getTime();
  return Math.max(0, Math.round(e - s));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Live timer format: HH:MM:SS (hours can exceed 24). */
export function formatHMS(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / MS_PER_SECOND);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** Totals format from the design system: "X hrs Y mins" (minutes are floored). */
export function formatHoursMinutes(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / MS_PER_MINUTE);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const hrs = h === 1 ? 'hr' : 'hrs';
  const mins = m === 1 ? 'min' : 'mins';
  return `${h} ${hrs} ${m} ${mins}`;
}

/** Short label for a planned duration, e.g. "30 min", "6 hrs", "1 hr 15 min". */
export function formatPlannedDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} ${h === 1 ? 'hr' : 'hrs'}`);
  if (m > 0 || h === 0) parts.push(`${m} min`);
  return parts.join(' ');
}

/** Spoken form used for screen-reader announcements. */
export function formatSpokenDuration(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / MS_PER_MINUTE);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h} ${h === 1 ? 'hour' : 'hours'} ${m} ${m === 1 ? 'minute' : 'minutes'}`;
}
