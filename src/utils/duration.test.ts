import { describe, expect, it } from 'vitest';
import { formatHMS, formatHoursMinutes, formatPlannedDuration, msBetween, MS_PER_HOUR, MS_PER_MINUTE } from './duration';

describe('duration utilities', () => {
  it('measures whole milliseconds between ISO timestamps', () => {
    expect(msBetween('2026-11-30T10:00:00.000Z', '2026-11-30T12:30:00.000Z')).toBe(2.5 * MS_PER_HOUR);
    expect(msBetween('2026-11-30T12:00:00.000Z', '2026-11-30T10:00:00.000Z')).toBe(0);
  });

  it('formats the live timer as HH:MM:SS, including more than 24 hours', () => {
    expect(formatHMS(0)).toBe('00:00:00');
    expect(formatHMS(MS_PER_HOUR + 2 * MS_PER_MINUTE + 3000 + 999)).toBe('01:02:03');
    expect(formatHMS(26 * MS_PER_HOUR)).toBe('26:00:00');
  });

  it('formats totals as hours and minutes using integer arithmetic', () => {
    expect(formatHoursMinutes(0)).toBe('0 hrs 0 mins');
    expect(formatHoursMinutes(MS_PER_HOUR + MS_PER_MINUTE)).toBe('1 hr 1 min');
    expect(formatHoursMinutes(128 * MS_PER_HOUR + 35 * MS_PER_MINUTE + 59_999)).toBe('128 hrs 35 mins');
    // Summing many sessions of 0.1 h stays exact because values are integer ms.
    const total = Array.from({ length: 30 }, () => 6 * MS_PER_MINUTE).reduce((a, b) => a + b, 0);
    expect(formatHoursMinutes(total)).toBe('3 hrs 0 mins');
  });

  it('labels planned durations', () => {
    expect(formatPlannedDuration(30)).toBe('30 min');
    expect(formatPlannedDuration(60)).toBe('1 hr');
    expect(formatPlannedDuration(360)).toBe('6 hrs');
    expect(formatPlannedDuration(75)).toBe('1 hr 15 min');
  });
});
