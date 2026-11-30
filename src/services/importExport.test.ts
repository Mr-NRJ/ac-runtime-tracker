import { describe, expect, it } from 'vitest';
import { parseImport, serializeAppData, validateAppData } from './importExport';
import { activeSession, appData, completed, local } from '../test/factories';

const valid = () => {
  const a = completed(local(2026, 11, 29, 10, 0), local(2026, 11, 29, 12, 0), 'live', 'note');
  const b = activeSession(local(2026, 11, 30, 9, 0), local(2026, 11, 30, 17, 0));
  return appData([a, b], b.id);
};

describe('import validation', () => {
  it('accepts a valid export (round trip)', () => {
    const data = valid();
    const result = parseImport(serializeAppData(data));
    expect(result).toEqual({ ok: true, data });
  });

  it('rejects text that is not JSON', () => {
    expect(parseImport('not json')).toEqual({ ok: false, errors: ['File is not valid JSON.'] });
  });

  it('rejects an unsupported schema version or wrong shape', () => {
    expect(validateAppData({ ...valid(), schemaVersion: 2 }).ok).toBe(false);
    expect(validateAppData({ ...valid(), sessions: 'nope' }).ok).toBe(false);
    expect(validateAppData([]).ok).toBe(false);
    expect(validateAppData(null).ok).toBe(false);
  });

  it('rejects sessions with invalid fields', () => {
    const data = valid();
    const bad = (patch: Record<string, unknown>) =>
      validateAppData({ ...data, sessions: [{ ...data.sessions[0], ...patch }, data.sessions[1]] });

    expect(bad({ startTime: 'yesterday' }).ok).toBe(false);
    expect(bad({ entryType: 'turbo' }).ok).toBe(false);
    expect(bad({ durationMs: 1.5 }).ok).toBe(false);
    expect(bad({ durationMs: 999 }).ok).toBe(false); // does not match start/end
    expect(bad({ endTime: data.sessions[0]!.startTime, durationMs: 0 }).ok).toBe(false);
    expect(bad({ note: 42 }).ok).toBe(false);
    expect(bad({ id: '' }).ok).toBe(false);
  });

  it('rejects two active sessions and mismatched activeSessionId', () => {
    const data = valid();
    const second = activeSession(local(2026, 11, 30, 10, 0));
    expect(validateAppData({ ...data, sessions: [...data.sessions, second] }).ok).toBe(false);
    expect(validateAppData({ ...data, activeSessionId: 'missing' }).ok).toBe(false);
    expect(validateAppData({ ...data, activeSessionId: null }).ok).toBe(false);
  });

  it('rejects duplicate ids and invalid preferences', () => {
    const data = valid();
    const s = data.sessions[0]!;
    expect(validateAppData({ ...data, sessions: [s, s, data.sessions[1]] }).ok).toBe(false);
    expect(validateAppData({ ...data, preferences: { theme: 'neon', timeFormat: '12-hour' } }).ok).toBe(false);
  });
});
