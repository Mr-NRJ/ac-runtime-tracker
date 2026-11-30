import { afterEach, describe, expect, it, vi } from 'vitest';
import { BACKUP_KEY, clearAppData, loadAppData, saveAppData, STORAGE_KEY } from './storage';
import { appData, completed, local } from '../test/factories';

describe('storage service', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns empty default data when nothing is stored', () => {
    const { data, error } = loadAppData();
    expect(error).toBeNull();
    expect(data.sessions).toEqual([]);
    expect(data.activeSessionId).toBeNull();
    expect(data.schemaVersion).toBe(1);
  });

  it('saves and loads data', () => {
    const data = appData([completed(local(2026, 11, 30, 8, 0), local(2026, 11, 30, 9, 0))]);
    expect(saveAppData(data)).toBe(true);
    expect(loadAppData()).toEqual({ data, error: null });
  });

  it('backs up unreadable data and starts empty', () => {
    localStorage.setItem(STORAGE_KEY, '{broken');
    const { data, error } = loadAppData();
    expect(error).toBe('corrupt');
    expect(data.sessions).toEqual([]);
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{broken');
  });

  it('reports a failed save (e.g. storage full)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(saveAppData(appData())).toBe(false);
  });

  it('clears stored data', () => {
    saveAppData(appData());
    clearAppData();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
