export type EntryType = 'live' | 'scheduled' | 'manual';

export interface ACSession {
  id: string;
  /** ISO 8601 timestamp */
  startTime: string;
  /** ISO 8601 timestamp; null while the session is active */
  endTime: string | null;
  /** ISO 8601 timestamp of a planned automatic stop, if any */
  scheduledEndTime: string | null;
  /** Integer milliseconds; null while the session is active */
  durationMs: number | null;
  entryType: EntryType;
  note: string;
  createdAt: string;
  updatedAt: string;
}

/** A session with an end time and a duration. */
export interface CompletedSession extends ACSession {
  endTime: string;
  durationMs: number;
}

export type ThemePreference = 'light' | 'dark' | 'system';
export type TimeFormat = '12-hour' | '24-hour';

export interface Preferences {
  theme: ThemePreference;
  timeFormat: TimeFormat;
}

export const SCHEMA_VERSION = 1 as const;

export interface AppData {
  schemaVersion: typeof SCHEMA_VERSION;
  sessions: ACSession[];
  activeSessionId: string | null;
  preferences: Preferences;
}

export type HistoryFilter = 'all' | 'today' | 'week' | 'month';

export interface RuntimeTotals {
  todayMs: number;
  weekMs: number;
  monthMs: number;
  allTimeMs: number;
}
