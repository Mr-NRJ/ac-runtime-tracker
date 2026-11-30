import type { ACSession, AppData, Preferences } from '../types/session';
import { createDefaultData } from '../services/storage';
import { finalizeAtScheduledEnd, isScheduledStopDue } from '../utils/sessionCalculations';

export type AppAction =
  | { type: 'start'; session: ACSession }
  | { type: 'updateActive'; session: ACSession }
  | { type: 'complete'; session: ACSession }
  | { type: 'finalizeScheduled'; now: Date }
  | { type: 'add'; session: ACSession }
  | { type: 'update'; session: ACSession }
  | { type: 'delete'; id: string }
  | { type: 'replace'; data: AppData }
  | { type: 'clear' }
  | { type: 'setPreferences'; preferences: Partial<Preferences> };

export function getActiveSession(state: AppData): ACSession | null {
  if (!state.activeSessionId) return null;
  return state.sessions.find((s) => s.id === state.activeSessionId) ?? null;
}

/**
 * If the active session's scheduled stop has passed, complete it at the scheduled
 * time. Used on load (app was closed) and when the in-app timer fires.
 */
export function finalizeDueSession(state: AppData, now: Date): { state: AppData; finalized: ACSession | null } {
  const active = getActiveSession(state);
  if (!active || !isScheduledStopDue(active, now)) return { state, finalized: null };
  const done = finalizeAtScheduledEnd(active, now);
  return {
    state: {
      ...state,
      activeSessionId: null,
      sessions: state.sessions.map((s) => (s.id === done.id ? done : s)),
    },
    finalized: done,
  };
}

export function appReducer(state: AppData, action: AppAction): AppData {
  switch (action.type) {
    case 'start':
      // Never allow two active sessions.
      if (state.activeSessionId !== null) return state;
      return {
        ...state,
        activeSessionId: action.session.id,
        sessions: [...state.sessions, action.session],
      };

    case 'updateActive':
      if (action.session.id !== state.activeSessionId) return state;
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.id === action.session.id ? action.session : s)),
      };

    case 'complete':
      if (action.session.id !== state.activeSessionId || action.session.endTime === null) return state;
      return {
        ...state,
        activeSessionId: null,
        sessions: state.sessions.map((s) => (s.id === action.session.id ? action.session : s)),
      };

    case 'finalizeScheduled':
      return finalizeDueSession(state, action.now).state;

    case 'add':
      if (action.session.endTime === null) return state;
      return { ...state, sessions: [...state.sessions, action.session] };

    case 'update':
      // Only completed sessions can be edited through this action.
      if (action.session.endTime === null || action.session.id === state.activeSessionId) return state;
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.id === action.session.id ? action.session : s)),
      };

    case 'delete':
      if (action.id === state.activeSessionId) return state;
      return { ...state, sessions: state.sessions.filter((s) => s.id !== action.id) };

    case 'replace':
      return action.data;

    case 'clear':
      return { ...createDefaultData(), preferences: state.preferences };

    case 'setPreferences':
      return { ...state, preferences: { ...state.preferences, ...action.preferences } };
  }
}
