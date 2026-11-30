import { describe, expect, it } from 'vitest';
import { MESSAGES, parseScheduleMinutes, validateEnd, validateSessionRange, validateStart } from './validation';
import { local } from '../test/factories';

const NOW = local(2026, 11, 30, 15, 0);

describe('validateSessionRange', () => {
  it('accepts a valid range that crosses midnight', () => {
    const r = validateSessionRange(
      { startDate: '2026-11-29', startTime: '23:00', endDate: '2026-11-30', endTime: '01:30' },
      NOW,
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.end.getTime() - r.start.getTime()).toBe(2.5 * 3_600_000);
  });

  it('rejects an end time before or equal to the start time', () => {
    const before = validateSessionRange(
      { startDate: '2026-11-29', startTime: '18:00', endDate: '2026-11-29', endTime: '16:30' },
      NOW,
    );
    expect(before.ok).toBe(false);
    if (!before.ok) expect(before.errors.end).toBe(MESSAGES.endBeforeStart);

    const equal = validateSessionRange(
      { startDate: '2026-11-29', startTime: '18:00', endDate: '2026-11-29', endTime: '18:00' },
      NOW,
    );
    expect(equal.ok).toBe(false);
  });

  it('requires all fields and rejects future times and long notes', () => {
    const missing = validateSessionRange({ startDate: '', startTime: '10:00', endDate: '2026-11-30', endTime: '' }, NOW);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.errors.start).toBe(MESSAGES.startRequired);
      expect(missing.errors.end).toBe(MESSAGES.endRequired);
    }
    const future = validateSessionRange(
      { startDate: '2026-11-30', startTime: '14:00', endDate: '2026-11-30', endTime: '18:00' },
      NOW,
    );
    expect(future.ok).toBe(false);
    if (!future.ok) expect(future.errors.end).toBe(MESSAGES.endInFuture);

    const longNote = validateSessionRange(
      { startDate: '2026-11-30', startTime: '10:00', endDate: '2026-11-30', endTime: '11:00', note: 'x'.repeat(201) },
      NOW,
    );
    expect(longNote.ok).toBe(false);
  });

  it('rejects impossible dates', () => {
    const r = validateSessionRange({ startDate: '2026-02-30', startTime: '10:00', endDate: '2026-03-01', endTime: '10:00' }, NOW);
    expect(r.ok).toBe(false);
  });
});

describe('validateEnd / validateStart', () => {
  it('prevents stopping before the start time', () => {
    expect(validateEnd(local(2026, 11, 30, 10, 0), local(2026, 11, 30, 9, 59), NOW)).toBe(MESSAGES.endBeforeStart);
    expect(validateEnd(local(2026, 11, 30, 10, 0), local(2026, 11, 30, 10, 1), NOW)).toBeNull();
  });

  it('prevents a start in the future', () => {
    expect(validateStart(local(2026, 11, 30, 16, 0), NOW)).toBe(MESSAGES.startInFuture);
    expect(validateStart(local(2026, 11, 30, 14, 0), NOW)).toBeNull();
  });
});

describe('parseScheduleMinutes', () => {
  it('parses custom hours and minutes', () => {
    expect(parseScheduleMinutes('6', '0')).toEqual({ ok: true, minutes: 360 });
    expect(parseScheduleMinutes('', '45')).toEqual({ ok: true, minutes: 45 });
    expect(parseScheduleMinutes('0', '0').ok).toBe(false);
    expect(parseScheduleMinutes('1.5', '0').ok).toBe(false);
    expect(parseScheduleMinutes('2', '75').ok).toBe(false);
    expect(parseScheduleMinutes('24', '1').ok).toBe(false);
  });
});
