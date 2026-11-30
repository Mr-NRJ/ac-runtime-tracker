import { SCHEMA_VERSION, type ACSession, type AppData, type EntryType } from '../types/session';
import { STORAGE_KEY } from '../services/storage';

let counter = 0;

export function completed(start: Date, end: Date, entryType: EntryType = 'manual', note = ''): ACSession {
  counter += 1;
  return {
    id: `test-${counter}`,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    scheduledEndTime: null,
    durationMs: end.getTime() - start.getTime(),
    entryType,
    note,
    createdAt: start.toISOString(),
    updatedAt: start.toISOString(),
  };
}

export function activeSession(start: Date, scheduledEnd: Date | null = null): ACSession {
  counter += 1;
  return {
    id: `active-${counter}`,
    startTime: start.toISOString(),
    endTime: null,
    scheduledEndTime: scheduledEnd ? scheduledEnd.toISOString() : null,
    durationMs: null,
    entryType: 'live',
    note: '',
    createdAt: start.toISOString(),
    updatedAt: start.toISOString(),
  };
}

export function appData(sessions: ACSession[] = [], activeSessionId: string | null = null): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessions,
    activeSessionId,
    preferences: { theme: 'light', timeFormat: '12-hour' },
  };
}

export function seedStorage(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function readStorage(): AppData {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as AppData;
}

/** Local-time date helper: month is 1-based for readability. */
export function local(y: number, m: number, d: number, h = 0, min = 0, s = 0): Date {
  return new Date(y, m - 1, d, h, min, s);
}
