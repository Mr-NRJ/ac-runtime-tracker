import { describe, expect, it } from 'vitest';
import { appReducer, finalizeDueSession } from './appReducer';
import { activeSession, appData, completed, local } from '../test/factories';

describe('appReducer', () => {
  it('never allows two active sessions', () => {
    const first = activeSession(local(2026, 11, 30, 9, 0));
    const state = appReducer(appData(), { type: 'start', session: first });
    expect(state.activeSessionId).toBe(first.id);
    const second = activeSession(local(2026, 11, 30, 10, 0));
    const after = appReducer(state, { type: 'start', session: second });
    expect(after).toBe(state);
    expect(after.sessions.filter((s) => s.endTime === null)).toHaveLength(1);
  });

  it('deletes and edits completed sessions only', () => {
    const done = completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 9, 0));
    const running = activeSession(local(2026, 11, 30, 10, 0));
    const state = appData([done, running], running.id);
    expect(appReducer(state, { type: 'delete', id: running.id })).toBe(state);
    expect(appReducer(state, { type: 'delete', id: done.id }).sessions).toEqual([running]);
  });

  it('finalizes a due scheduled session on load at its scheduled time', () => {
    const s = activeSession(local(2026, 11, 30, 1, 0), local(2026, 11, 30, 3, 0));
    const { state, finalized } = finalizeDueSession(appData([s], s.id), local(2026, 11, 30, 9, 0));
    expect(state.activeSessionId).toBeNull();
    expect(finalized?.endTime).toBe(local(2026, 11, 30, 3, 0).toISOString());
    expect(finalized?.durationMs).toBe(2 * 3_600_000);
  });

  it('clear keeps preferences', () => {
    const state = { ...appData([completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 9, 0))]) };
    state.preferences = { theme: 'dark', timeFormat: '24-hour' };
    const cleared = appReducer(state, { type: 'clear' });
    expect(cleared.sessions).toEqual([]);
    expect(cleared.preferences).toEqual({ theme: 'dark', timeFormat: '24-hour' });
  });
});
