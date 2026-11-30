import { format } from 'date-fns';
import {
  SCHEMA_VERSION,
  type ACSession,
  type AppData,
  type EntryType,
  type Preferences,
} from '../types/session';
import { msBetween } from '../utils/duration';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_NOTE = 500;
const ENTRY_TYPES: readonly EntryType[] = ['live', 'scheduled', 'manual'];

export type ValidationResult = { ok: true; data: AppData } | { ok: false; errors: string[] };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Accept only full ISO 8601 date-time strings that parse to a real instant. */
export function isIsoTimestamp(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(v) &&
    !Number.isNaN(Date.parse(v))
  );
}

function validateSession(raw: unknown, index: number, errors: string[]): ACSession | null {
  const where = `Session ${index + 1}`;
  if (!isObject(raw)) {
    errors.push(`${where} is not an object.`);
    return null;
  }
  const before = errors.length;
  const { id, startTime, endTime, scheduledEndTime, durationMs, entryType, note, createdAt, updatedAt } =
    raw;

  if (typeof id !== 'string' || id.trim() === '') errors.push(`${where}: missing id.`);
  if (!isIsoTimestamp(startTime)) errors.push(`${where}: invalid startTime.`);
  if (endTime !== null && !isIsoTimestamp(endTime)) errors.push(`${where}: invalid endTime.`);
  if (scheduledEndTime !== null && !isIsoTimestamp(scheduledEndTime))
    errors.push(`${where}: invalid scheduledEndTime.`);
  if (durationMs !== null && (typeof durationMs !== 'number' || !Number.isInteger(durationMs) || durationMs < 0))
    errors.push(`${where}: durationMs must be a whole number of milliseconds or null.`);
  if (!ENTRY_TYPES.includes(entryType as EntryType)) errors.push(`${where}: invalid entryType.`);
  if (typeof note !== 'string' || note.length > MAX_NOTE) errors.push(`${where}: invalid note.`);
  if (!isIsoTimestamp(createdAt)) errors.push(`${where}: invalid createdAt.`);
  if (!isIsoTimestamp(updatedAt)) errors.push(`${where}: invalid updatedAt.`);

  if (errors.length > before) return null;

  const start = startTime as string;
  const end = endTime as string | null;
  if ((end === null) !== (durationMs === null)) {
    errors.push(`${where}: endTime and durationMs must both be set or both be null.`);
    return null;
  }
  if (end !== null) {
    if (Date.parse(end) <= Date.parse(start)) {
      errors.push(`${where}: end time is not after start time.`);
      return null;
    }
    if (msBetween(start, end) !== durationMs) {
      errors.push(`${where}: durationMs does not match its start and end times.`);
      return null;
    }
  }

  return {
    id: id as string,
    startTime: start,
    endTime: end,
    scheduledEndTime: scheduledEndTime as string | null,
    durationMs: durationMs as number | null,
    entryType: entryType as EntryType,
    note: note as string,
    createdAt: createdAt as string,
    updatedAt: updatedAt as string,
  };
}

function validatePreferences(raw: unknown, errors: string[]): Preferences | null {
  if (!isObject(raw)) {
    errors.push('Preferences are missing.');
    return null;
  }
  const { theme, timeFormat } = raw;
  if (theme !== 'light' && theme !== 'dark' && theme !== 'system') {
    errors.push('Preferences: invalid theme.');
    return null;
  }
  if (timeFormat !== '12-hour' && timeFormat !== '24-hour') {
    errors.push('Preferences: invalid timeFormat.');
    return null;
  }
  return { theme, timeFormat };
}

/** Strictly validate an unknown value as AppData (schema version 1). */
export function validateAppData(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isObject(raw)) return { ok: false, errors: ['File does not contain an AC Runtime Tracker backup.'] };
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return { ok: false, errors: [`Unsupported schema version: ${String(raw.schemaVersion)}.`] };
  }
  if (!Array.isArray(raw.sessions)) return { ok: false, errors: ['sessions must be a list.'] };

  const sessions: ACSession[] = [];
  raw.sessions.forEach((s, i) => {
    const valid = validateSession(s, i, errors);
    if (valid) sessions.push(valid);
  });

  const ids = new Set<string>();
  for (const s of sessions) {
    if (ids.has(s.id)) errors.push(`Duplicate session id: ${s.id}.`);
    ids.add(s.id);
  }

  const activeSessionId = raw.activeSessionId;
  const openSessions = sessions.filter((s) => s.endTime === null);
  if (activeSessionId !== null && typeof activeSessionId !== 'string') {
    errors.push('activeSessionId must be a string or null.');
  } else if (openSessions.length > 1) {
    errors.push('More than one active session found.');
  } else if (activeSessionId === null && openSessions.length === 1) {
    errors.push('A session has no end time but is not marked active.');
  } else if (activeSessionId !== null && openSessions[0]?.id !== activeSessionId) {
    errors.push('activeSessionId does not match an active session.');
  }

  const preferences = validatePreferences(raw.preferences, errors);

  if (errors.length > 0 || !preferences) return { ok: false, errors };
  return {
    ok: true,
    data: {
      schemaVersion: SCHEMA_VERSION,
      sessions,
      activeSessionId: activeSessionId as string | null,
      preferences,
    },
  };
}

/** Parse and validate the text of an exported JSON file. */
export function parseImport(text: string): ValidationResult {
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, errors: ['File is too large (max 5 MB).'] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['File is not valid JSON.'] };
  }
  return validateAppData(parsed);
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function exportFilename(now: Date): string {
  return `ac-runtime-tracker-${format(now, 'yyyy-MM-dd-HHmm')}.json`;
}

/** Trigger a browser download of all data as JSON. */
export function downloadExport(data: AppData, now: Date): void {
  const blob = new Blob([serializeAppData(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFilename(now);
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke after the click has been handled so the download is not cancelled.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsText(file);
  });
}
