import { useCallback, useMemo } from 'react';
import type { ACSession, AppData, Preferences } from '../types/session';
import { useAppData } from './useAppData';
import {
  calculateTotals,
  createManualSession,
  editCompletedSession,
  findOverlaps,
  getLocaleWeekStartsOn,
} from '../utils/sessionCalculations';
import { clearAppData } from '../services/storage';

export function useSessions(now: Date) {
  const { data, dispatch } = useAppData();
  const weekStartsOn = useMemo(() => getLocaleWeekStartsOn(), []);

  // Totals depend only on the current minute, not every second tick.
  const minuteKey = Math.floor(now.getTime() / 60_000);
  const totals = useMemo(
    () => calculateTotals(data.sessions, new Date(minuteKey * 60_000), weekStartsOn),
    [data.sessions, minuteKey, weekStartsOn],
  );

  const overlapsFor = useCallback(
    (start: Date, end: Date, excludeId?: string): ACSession[] =>
      findOverlaps(start, end, data.sessions, new Date(), excludeId),
    [data.sessions],
  );

  const addManual = useCallback(
    (start: Date, end: Date, note: string) => {
      const session = createManualSession(start, end, note, new Date());
      dispatch({ type: 'add', session });
      return session;
    },
    [dispatch],
  );

  const editSession = useCallback(
    (session: ACSession, start: Date, end: Date, note: string) => {
      const updated = editCompletedSession(session, start, end, note, new Date());
      dispatch({ type: 'update', session: updated });
      return updated;
    },
    [dispatch],
  );

  const deleteSession = useCallback((id: string) => dispatch({ type: 'delete', id }), [dispatch]);
  const restoreSession = useCallback(
    (session: ACSession) => dispatch({ type: 'add', session }),
    [dispatch],
  );
  const replaceAll = useCallback((next: AppData) => dispatch({ type: 'replace', data: next }), [dispatch]);
  const clearAll = useCallback(() => {
    clearAppData();
    dispatch({ type: 'clear' });
  }, [dispatch]);
  const setPreferences = useCallback(
    (preferences: Partial<Preferences>) => dispatch({ type: 'setPreferences', preferences }),
    [dispatch],
  );

  return {
    data,
    sessions: data.sessions,
    preferences: data.preferences,
    weekStartsOn,
    totals,
    overlapsFor,
    addManual,
    editSession,
    deleteSession,
    restoreSession,
    replaceAll,
    clearAll,
    setPreferences,
  };
}
