import { afterEach, describe, expect, it, vi } from 'vitest';
import { readItem, safeStorage, writeItem } from '../../../src/infrastructure/voice/storage';

afterEach(() => vi.unstubAllGlobals());

describe('safeStorage', () => {
  it('returns the window localStorage', () => {
    const localStorage = { getItem: vi.fn(), setItem: vi.fn() };
    vi.stubGlobal('window', { localStorage });
    expect(safeStorage()).toBe(localStorage);
  });

  it('returns null when the browser blocks storage', () => {
    vi.stubGlobal('window', {
      get localStorage(): never {
        throw new Error('blocked');
      },
    });
    expect(safeStorage()).toBeNull();
  });
});

describe('readItem and writeItem', () => {
  const blocked = {
    getItem: (): never => {
      throw new Error('blocked');
    },
    setItem: (): never => {
      throw new Error('blocked');
    },
  };

  it('round-trips through the storage under the given key', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
    writeItem(storage, 'k', 'v');
    expect(data.get('k')).toBe('v');
    expect(readItem(storage, 'k')).toBe('v');
    expect(readItem(storage, 'other')).toBeNull();
  });

  it('reads null and writes nothing from a missing or blocked storage', () => {
    for (const storage of [null, blocked]) {
      expect(readItem(storage, 'k')).toBeNull();
      expect(() => writeItem(storage, 'k', 'v')).not.toThrow();
    }
  });
});
