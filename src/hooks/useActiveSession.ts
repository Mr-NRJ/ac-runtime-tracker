import { useCallback, useEffect, useRef } from 'react';
import type { ACSession } from '../types/session';
import { useAppData } from './useAppData';
import { getActiveSession } from '../state/appReducer';
import {
  activeElapsedMs,
  completeSession,
  createActiveSession,
  finalizeAtScheduledEnd,
} from '../utils/sessionCalculations';

// setTimeout overflows above 2^31 - 1 ms (~24.8 days).
const MAX_TIMEOUT_MS = 2_147_483_647;

interface Options {
  /** Called when the in-app timer auto-stops a scheduled session. */
  onScheduledStop?: (session: ACSession) => void;
}

export function useActiveSession(now: Date, { onScheduledStop }: Options = {}) {
  const { data, dispatch } = useAppData();
  const active = getActiveSession(data);
  const elapsedMs = active ? activeElapsedMs(active, now) : 0;

  const onStopRef = useRef(onScheduledStop);
  onStopRef.current = onScheduledStop;
  const finalizedIds = useRef(new Set<string>());

  // While the app is open, stop exactly at scheduledEndTime. The session is always
  // finalized at the scheduled time, even if the timer fires late (throttled tab).
  const activeId = active?.id;
  const scheduled = active?.scheduledEndTime ?? null;
  useEffect(() => {
    if (!active || !scheduled) return;
    const finalize = () => {
      const at = new Date();
      if (Date.parse(scheduled) > at.getTime()) return false;
      if (finalizedIds.current.has(active.id)) return true;
      finalizedIds.current.add(active.id);
      dispatch({ type: 'finalizeScheduled', now: at });
      onStopRef.current?.(finalizeAtScheduledEnd(active, at));
      return true;
    };
    if (finalize()) return;

    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      const delay = Math.min(Math.max(0, Date.parse(scheduled) - Date.now()), MAX_TIMEOUT_MS);
      timer = setTimeout(() => {
        if (!finalize()) arm();
      }, delay);
    };
    arm();

    // Mobile browsers may suspend timers in the background; re-check on return.
    const onVisible = () => {
      if (document.visibilityState === 'visible') finalize();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // `active` is captured for the callback; re-arm only when identity or schedule changes.
  }, [activeId, scheduled, dispatch]);

  const start = useCallback(
    (startAt: Date, scheduledEnd: Date | null): ACSession | null => {
      if (data.activeSessionId !== null) return null;
      const session = createActiveSession(startAt, scheduledEnd, new Date());
      dispatch({ type: 'start', session });
      return session;
    },
    [data.activeSessionId, dispatch],
  );

  const stop = useCallback(
    (endAt: Date, note?: string): ACSession | null => {
      if (!active) return null;
      const done = completeSession(active, endAt, new Date(), note);
      dispatch({ type: 'complete', session: done });
      return done;
    },
    [active, dispatch],
  );

  const update = useCallback(
    (startAt: Date, scheduledEnd: Date | null) => {
      if (!active) return;
      dispatch({
        type: 'updateActive',
        session: {
          ...active,
          startTime: startAt.toISOString(),
          scheduledEndTime: scheduledEnd ? scheduledEnd.toISOString() : null,
          updatedAt: new Date().toISOString(),
        },
      });
    },
    [active, dispatch],
  );

  return { active, elapsedMs, start, stop, update };
}
