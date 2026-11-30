import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
  type Day,
} from 'date-fns';
import type {
  ACSession,
  CompletedSession,
  EntryType,
  HistoryFilter,
  RuntimeTotals,
} from '../types/session';
import { msBetween } from './duration';

export function isCompleted(session: ACSession): session is CompletedSession {
  return session.endTime !== null && session.durationMs !== null;
}

export function completedSessions(sessions: ACSession[]): CompletedSession[] {
  return sessions.filter(isCompleted);
}

/** Week start day from the browser locale (Intl weekInfo), falling back to Monday. */
export function getLocaleWeekStartsOn(locale?: string): Day {
  try {
    const loc = new Intl.Locale(locale ?? navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    if (info && info.firstDay >= 1 && info.firstDay <= 7) {
      // Intl uses 1 = Monday … 7 = Sunday; date-fns uses 0 = Sunday … 6 = Saturday.
      return (info.firstDay % 7) as Day;
    }
  } catch {
    // Older browsers without Intl.Locale support fall through to the default.
  }
  return 1;
}

interface Range {
  start: number;
  end: number;
}

export function periodRange(
  filter: Exclude<HistoryFilter, 'all'>,
  now: Date,
  weekStartsOn: Day,
): Range {
  switch (filter) {
    case 'today':
      return { start: startOfDay(now).getTime(), end: endOfDay(now).getTime() + 1 };
    case 'week':
      return {
        start: startOfWeek(now, { weekStartsOn }).getTime(),
        end: endOfWeek(now, { weekStartsOn }).getTime() + 1,
      };
    case 'month':
      return { start: startOfMonth(now).getTime(), end: endOfMonth(now).getTime() + 1 };
  }
}

/** Milliseconds of a session that fall inside [range.start, range.end). */
function overlapWithRange(session: CompletedSession, range: Range): number {
  const s = Math.max(Date.parse(session.startTime), range.start);
  const e = Math.min(Date.parse(session.endTime), range.end);
  return Math.max(0, e - s);
}

/**
 * Totals for each period. A session that crosses a period boundary (e.g. midnight)
 * only contributes the part that falls inside that period, so "Today" never
 * includes time from yesterday. All-time uses the stored integer durations.
 */
export function calculateTotals(
  sessions: ACSession[],
  now: Date,
  weekStartsOn: Day = 1,
): RuntimeTotals {
  const done = completedSessions(sessions);
  const today = periodRange('today', now, weekStartsOn);
  const week = periodRange('week', now, weekStartsOn);
  const month = periodRange('month', now, weekStartsOn);

  let todayMs = 0;
  let weekMs = 0;
  let monthMs = 0;
  let allTimeMs = 0;
  for (const s of done) {
    todayMs += overlapWithRange(s, today);
    weekMs += overlapWithRange(s, week);
    monthMs += overlapWithRange(s, month);
    allTimeMs += s.durationMs;
  }
  return { todayMs, weekMs, monthMs, allTimeMs };
}

/** Completed sessions, newest start first. */
export function sortByStartDesc<T extends ACSession>(sessions: T[]): T[] {
  return [...sessions].sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime));
}

/** Completed sessions that touch the selected period and type, newest first. */
export function filterHistory(
  sessions: ACSession[],
  period: HistoryFilter,
  type: EntryType | 'all',
  now: Date,
  weekStartsOn: Day = 1,
): CompletedSession[] {
  let done = completedSessions(sessions);
  if (type !== 'all') done = done.filter((s) => s.entryType === type);
  if (period !== 'all') {
    const range = periodRange(period, now, weekStartsOn);
    done = done.filter((s) => overlapWithRange(s, range) > 0);
  }
  return sortByStartDesc(done);
}

/**
 * Sessions whose time span overlaps [start, end). Touching end-to-start is not an
 * overlap. An active session is treated as running until `now`.
 */
export function findOverlaps(
  start: Date,
  end: Date,
  sessions: ACSession[],
  now: Date,
  excludeId?: string,
): ACSession[] {
  const a = start.getTime();
  const b = end.getTime();
  return sessions.filter((s) => {
    if (s.id === excludeId) return false;
    const sStart = Date.parse(s.startTime);
    const sEnd = s.endTime ? Date.parse(s.endTime) : now.getTime();
    return sStart < b && a < sEnd;
  });
}

/** True when an active session's scheduled stop time has been reached. */
export function isScheduledStopDue(session: ACSession, now: Date): boolean {
  return (
    session.endTime === null &&
    session.scheduledEndTime !== null &&
    Date.parse(session.scheduledEndTime) <= now.getTime()
  );
}

/**
 * Complete an active session at its scheduled stop time — never at the (later)
 * moment the app notices, e.g. when it is reopened.
 */
export function finalizeAtScheduledEnd(session: ACSession, now: Date): CompletedSession {
  if (!session.scheduledEndTime) {
    throw new Error('Session has no scheduled end time');
  }
  const endTime = session.scheduledEndTime;
  return {
    ...session,
    endTime,
    durationMs: msBetween(session.startTime, endTime),
    entryType: 'scheduled',
    updatedAt: now.toISOString(),
  };
}

/** Elapsed time of an active session, capped at its scheduled stop. */
export function activeElapsedMs(session: ACSession, now: Date): number {
  const cap = session.scheduledEndTime ? Date.parse(session.scheduledEndTime) : Infinity;
  const end = Math.min(now.getTime(), cap);
  return Math.max(0, end - Date.parse(session.startTime));
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createActiveSession(
  start: Date,
  scheduledEnd: Date | null,
  now: Date,
): ACSession {
  const ts = now.toISOString();
  return {
    id: newId(),
    startTime: start.toISOString(),
    endTime: null,
    scheduledEndTime: scheduledEnd ? scheduledEnd.toISOString() : null,
    durationMs: null,
    // Becomes "scheduled" only if the timer actually ends it (see finalizeAtScheduledEnd).
    entryType: 'live',
    note: '',
    createdAt: ts,
    updatedAt: ts,
  };
}

/** Manually stop an active session; it is recorded as a live entry. */
export function completeSession(
  session: ACSession,
  end: Date,
  now: Date,
  note?: string,
): CompletedSession {
  const endTime = end.toISOString();
  return {
    ...session,
    endTime,
    durationMs: msBetween(session.startTime, endTime),
    entryType: 'live',
    note: note === undefined ? session.note : note.trim(),
    updatedAt: now.toISOString(),
  };
}

export function createManualSession(
  start: Date,
  end: Date,
  note: string,
  now: Date,
): CompletedSession {
  const ts = now.toISOString();
  return {
    id: newId(),
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    scheduledEndTime: null,
    durationMs: msBetween(start, end),
    entryType: 'manual',
    note: note.trim(),
    createdAt: ts,
    updatedAt: ts,
  };
}

/** Apply edited times/note to a completed session, recalculating its duration. */
export function editCompletedSession(
  session: ACSession,
  start: Date,
  end: Date,
  note: string,
  now: Date,
): CompletedSession {
  return {
    ...session,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    durationMs: msBetween(start, end),
    note: note.trim(),
    updatedAt: now.toISOString(),
  };
}
