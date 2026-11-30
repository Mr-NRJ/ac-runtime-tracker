import { SCHEMA_VERSION, type AppData, type TimeFormat } from '../types/session';
import { validateAppData } from './importExport';

export const STORAGE_KEY = 'ac-runtime-tracker:data';
export const BACKUP_KEY = 'ac-runtime-tracker:unreadable-backup';

export type LoadError = 'unavailable' | 'corrupt';

export interface LoadResult {
  data: AppData;
  error: LoadError | null;
}

function detectTimeFormat(): TimeFormat {
  try {
    const hour12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12;
    return hour12 === false ? '24-hour' : '12-hour';
  } catch {
    return '12-hour';
  }
}

export function createDefaultData(): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessions: [],
    activeSessionId: null,
    preferences: { theme: 'system', timeFormat: detectTimeFormat() },
  };
}

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Load saved data. Unreadable data is copied to a backup key before falling back
 * to empty data, so it is never silently overwritten.
 */
export function loadAppData(): LoadResult {
  const storage = getStorage();
  if (!storage) return { data: createDefaultData(), error: 'unavailable' };

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { data: createDefaultData(), error: 'unavailable' };
  }
  if (raw === null) return { data: createDefaultData(), error: null };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  const result = validateAppData(parsed);
  if (result.ok) return { data: result.data, error: null };

  try {
    storage.setItem(BACKUP_KEY, raw);
  } catch {
    // Backup is best-effort; the original value is still in STORAGE_KEY until the next save.
  }
  return { data: createDefaultData(), error: 'corrupt' };
}

/** Persist data. Returns false if the browser refused (quota, private mode, disabled). */
export function saveAppData(data: AppData): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearAppData(): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    storage.removeItem(BACKUP_KEY);
    return true;
  } catch {
    return false;
  }
}
