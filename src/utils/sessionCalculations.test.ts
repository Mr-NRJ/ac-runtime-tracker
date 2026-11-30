import { describe, expect, it } from 'vitest';
import {
  activeElapsedMs,
  calculateTotals,
  completeSession,
  createActiveSession,
  createManualSession,
  editCompletedSession,
  filterHistory,
  finalizeAtScheduledEnd,
  findOverlaps,
  isScheduledStopDue,
  sortByStartDesc,
} from './sessionCalculations';
import { MS_PER_HOUR, MS_PER_MINUTE } from './duration';
import { activeSession, completed, local } from '../test/factories';

// Monday 30 Nov 2026, 15:00 local time.
const NOW = local(2026, 11, 30, 15, 0);

describe('session lifecycle', () => {
  it('starts and stops a live session with an exact duration', () => {
    const start = local(2026, 11, 30, 9, 0);
    const s = createActiveSession(start, null, start);
    expect(s.endTime).toBeNull();
    expect(s.durationMs).toBeNull();
    const done = completeSession(s, local(2026, 11, 30, 10, 45, 30), NOW);
    expect(done.durationMs).toBe(MS_PER_HOUR + 45 * MS_PER_MINUTE + 30_000);
    expect(done.entryType).toBe('live');
  });

  it('calculates a manual session that crosses midnight', () => {
    const s = createManualSession(local(2026, 11, 29, 23, 0), local(2026, 11, 30, 1, 30), '  night  ', NOW);
    expect(s.durationMs).toBe(2.5 * MS_PER_HOUR);
    expect(s.note).toBe('night');
    expect(s.entryType).toBe('manual');
  });

  it('recalculates the duration when a completed session is edited', () => {
    const s = completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 9, 0));
    const edited = editCompletedSession(s, local(2026, 11, 30, 8, 0), local(2026, 11, 30, 11, 15), 'longer', NOW);
    expect(edited.id).toBe(s.id);
    expect(edited.durationMs).toBe(3.25 * MS_PER_HOUR);
    expect(edited.note).toBe('longer');
  });
});

describe('scheduled stop', () => {
  const start = local(2026, 11, 30, 10, 0);
  const scheduled = local(2026, 11, 30, 12, 0);

  it('is due only once the scheduled time is reached', () => {
    const s = activeSession(start, scheduled);
    expect(isScheduledStopDue(s, local(2026, 11, 30, 11, 59, 59))).toBe(false);
    expect(isScheduledStopDue(s, scheduled)).toBe(true);
    expect(isScheduledStopDue(activeSession(start), NOW)).toBe(false);
  });

  it('finalizes at scheduledEndTime, not at the later time the app reopens', () => {
    const s = activeSession(start, scheduled);
    const reopenedAt = local(2026, 12, 1, 9, 0); // next morning
    const done = finalizeAtScheduledEnd(s, reopenedAt);
    expect(done.endTime).toBe(scheduled.toISOString());
    expect(done.durationMs).toBe(2 * MS_PER_HOUR);
    expect(done.entryType).toBe('scheduled');
  });

  it('caps the live elapsed time at the scheduled stop', () => {
    const s = activeSession(start, scheduled);
    expect(activeElapsedMs(s, local(2026, 11, 30, 11, 0))).toBe(MS_PER_HOUR);
    expect(activeElapsedMs(s, local(2026, 11, 30, 18, 0))).toBe(2 * MS_PER_HOUR);
  });
});

describe('totals', () => {
  it('calculates today, this week, this month and all time', () => {
    const sessions = [
      completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 10, 0)), // today: 2h
      completed(local(2026, 11, 29, 23, 0), local(2026, 11, 30, 1, 0)), // crosses midnight: 1h today, 1h Sunday
      completed(local(2026, 11, 28, 14, 0), local(2026, 11, 28, 17, 0)), // Saturday last week: 3h
      completed(local(2026, 11, 3, 12, 0), local(2026, 11, 3, 16, 30)), // earlier this month: 4.5h
      completed(local(2026, 10, 31, 22, 0), local(2026, 11, 1, 2, 0)), // crosses month start: 2h in Nov
      completed(local(2025, 6, 1, 10, 0), local(2025, 6, 1, 15, 0)), // last year: 5h
      activeSession(local(2026, 11, 30, 14, 0)), // running sessions are not counted
    ];
    // Week starts Monday 30 Nov.
    const totals = calculateTotals(sessions, NOW, 1);
    expect(totals.todayMs).toBe(3 * MS_PER_HOUR);
    expect(totals.weekMs).toBe(3 * MS_PER_HOUR);
    expect(totals.monthMs).toBe((2 + 2 + 3 + 4.5 + 2) * MS_PER_HOUR);
    expect(totals.allTimeMs).toBe((2 + 2 + 3 + 4.5 + 4 + 5) * MS_PER_HOUR);
  });

  it('respects a Sunday week start', () => {
    const sessions = [completed(local(2026, 11, 29, 10, 0), local(2026, 11, 29, 12, 0))];
    expect(calculateTotals(sessions, NOW, 0).weekMs).toBe(2 * MS_PER_HOUR);
    expect(calculateTotals(sessions, NOW, 1).weekMs).toBe(0);
  });

  it('returns zero totals for no sessions', () => {
    expect(calculateTotals([], NOW)).toEqual({ todayMs: 0, weekMs: 0, monthMs: 0, allTimeMs: 0 });
  });
});

describe('history', () => {
  it('sorts newest first and filters by period and type', () => {
    const a = completed(local(2026, 11, 1, 8, 0), local(2026, 11, 1, 9, 0), 'live');
    const b = completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 9, 0), 'manual');
    const c = completed(local(2026, 10, 5, 8, 0), local(2026, 10, 5, 9, 0), 'scheduled');
    expect(sortByStartDesc([a, b, c]).map((s) => s.id)).toEqual([b.id, a.id, c.id]);
    expect(filterHistory([a, b, c], 'all', 'all', NOW).map((s) => s.id)).toEqual([b.id, a.id, c.id]);
    expect(filterHistory([a, b, c], 'today', 'all', NOW).map((s) => s.id)).toEqual([b.id]);
    expect(filterHistory([a, b, c], 'month', 'all', NOW).map((s) => s.id)).toEqual([b.id, a.id]);
    expect(filterHistory([a, b, c], 'all', 'scheduled', NOW).map((s) => s.id)).toEqual([c.id]);
  });
});

describe('overlap detection', () => {
  const existing = completed(local(2026, 11, 30, 10, 0), local(2026, 11, 30, 12, 0));

  it('detects partial, containing and contained overlaps', () => {
    expect(findOverlaps(local(2026, 11, 30, 11, 0), local(2026, 11, 30, 13, 0), [existing], NOW)).toHaveLength(1);
    expect(findOverlaps(local(2026, 11, 30, 9, 0), local(2026, 11, 30, 13, 0), [existing], NOW)).toHaveLength(1);
    expect(findOverlaps(local(2026, 11, 30, 10, 30), local(2026, 11, 30, 11, 0), [existing], NOW)).toHaveLength(1);
  });

  it('does not treat back-to-back sessions as overlapping', () => {
    expect(findOverlaps(local(2026, 11, 30, 12, 0), local(2026, 11, 30, 13, 0), [existing], NOW)).toHaveLength(0);
    expect(findOverlaps(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 10, 0), [existing], NOW)).toHaveLength(0);
  });

  it('ignores the session being edited and treats an active session as running until now', () => {
    expect(findOverlaps(local(2026, 11, 30, 11, 0), local(2026, 11, 30, 13, 0), [existing], NOW, existing.id)).toHaveLength(0);
    const running = activeSession(local(2026, 11, 30, 14, 0));
    expect(findOverlaps(local(2026, 11, 30, 14, 30), local(2026, 11, 30, 14, 45), [running], NOW)).toHaveLength(1);
  });
});
