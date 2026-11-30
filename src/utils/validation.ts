import { combineDateAndTime } from './dateFormatting';
import { MS_PER_MINUTE } from './duration';

export const NOTE_MAX_LENGTH = 200;
export const MAX_SCHEDULE_MINUTES = 24 * 60;

// Inputs only have minute precision, so "now" typed into a time field can be up to
// a minute behind or ahead of the real clock. Allow that much slack for "future" checks.
const FUTURE_TOLERANCE_MS = MS_PER_MINUTE;

export const MESSAGES = {
  startRequired: 'Enter a start date and time.',
  endRequired: 'Enter an end date and time.',
  startInvalid: 'Start date or time is not valid.',
  endInvalid: 'End date or time is not valid.',
  endBeforeStart: 'End time must be after start time.',
  startInFuture: 'Start time cannot be in the future.',
  endInFuture: 'End time cannot be in the future.',
  noteTooLong: `Note must be ${NOTE_MAX_LENGTH} characters or fewer.`,
  scheduleInvalid: 'Enter hours (0–24) and minutes (0–59).',
  scheduleZero: 'Timer must be at least 1 minute.',
  scheduleTooLong: 'Timer cannot be longer than 24 hours.',
} as const;

export type FieldErrors = Partial<Record<'start' | 'end' | 'note' | 'schedule', string>>;

export interface RangeInput {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  note?: string;
}

export type RangeResult =
  | { ok: true; start: Date; end: Date }
  | { ok: false; errors: FieldErrors };

/** Validate a completed session's start/end inputs. Supports ranges that cross midnight. */
export function validateSessionRange(input: RangeInput, now: Date): RangeResult {
  const errors: FieldErrors = {};
  const start = parsePart(input.startDate, input.startTime, 'start', errors);
  const end = parsePart(input.endDate, input.endTime, 'end', errors);

  if (start && start.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) {
    errors.start = MESSAGES.startInFuture;
  }
  if (start && end && end.getTime() <= start.getTime()) {
    errors.end = MESSAGES.endBeforeStart;
  } else if (end && end.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) {
    errors.end = MESSAGES.endInFuture;
  }
  const noteError = validateNote(input.note ?? '');
  if (noteError) errors.note = noteError;

  if (Object.keys(errors).length > 0 || !start || !end) return { ok: false, errors };
  return { ok: true, start, end };
}

/** Validate an end instant against an existing start (used when stopping a session). */
export function validateEnd(start: Date, end: Date | null, now: Date): string | null {
  if (!end) return MESSAGES.endInvalid;
  if (end.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) return MESSAGES.endInFuture;
  if (end.getTime() <= start.getTime()) return MESSAGES.endBeforeStart;
  return null;
}

/** Validate a new session's start instant. */
export function validateStart(start: Date | null, now: Date): string | null {
  if (!start) return MESSAGES.startInvalid;
  if (start.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) return MESSAGES.startInFuture;
  return null;
}

export function validateNote(note: string): string | null {
  return note.trim().length > NOTE_MAX_LENGTH ? MESSAGES.noteTooLong : null;
}

/** Parse custom timer hours/minutes text inputs into whole minutes. */
export function parseScheduleMinutes(
  hours: string,
  minutes: string,
): { ok: true; minutes: number } | { ok: false; error: string } {
  const h = hours.trim() === '' ? 0 : Number(hours);
  const m = minutes.trim() === '' ? 0 : Number(minutes);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 24 || m < 0 || m > 59) {
    return { ok: false, error: MESSAGES.scheduleInvalid };
  }
  const total = h * 60 + m;
  if (total === 0) return { ok: false, error: MESSAGES.scheduleZero };
  if (total > MAX_SCHEDULE_MINUTES) return { ok: false, error: MESSAGES.scheduleTooLong };
  return { ok: true, minutes: total };
}

function parsePart(
  date: string,
  time: string,
  field: 'start' | 'end',
  errors: FieldErrors,
): Date | null {
  if (!date || !time) {
    errors[field] = field === 'start' ? MESSAGES.startRequired : MESSAGES.endRequired;
    return null;
  }
  const d = combineDateAndTime(date, time);
  if (!d) {
    errors[field] = field === 'start' ? MESSAGES.startInvalid : MESSAGES.endInvalid;
    return null;
  }
  return d;
}
