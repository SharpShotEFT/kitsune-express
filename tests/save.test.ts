import { describe, expect, it } from 'vitest';
import {
  SAVE_KEY,
  defaultSave,
  isStageUnlocked,
  loadSave,
  recordStageClear,
  stampCount,
  totalStamps,
  validateSave,
  writeSave,
  type SaveData,
  type StorageLike,
} from '../src/engine/save';

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

describe('defaults', () => {
  it('starts with stage 1 unlocked, muted and no stamps', () => {
    const save = defaultSave();
    expect(save.unlocked[0]).toBe(true);
    expect(save.unlocked[1]).toBe(false);
    expect(save.muted).toBe(true);
    expect(save.unlockAll).toBe(false);
    expect(save.letters).toBe(0);
  });
});

describe('round trip', () => {
  it('writes and reads the same profile', () => {
    const storage = new MemoryStorage();
    const save: SaveData = {
      ...defaultSave(),
      muted: false,
      unlockAll: true,
      letters: 7,
      stamps: { '1': [true, false, true] },
      bestTimes: { '1': 61234 },
      unlocked: [true, true, false, false],
    };
    writeSave(save, storage);
    expect(storage.getItem(SAVE_KEY)).toBeTruthy();
    const loaded = loadSave(storage);
    expect(loaded).toEqual(save);
  });
});

describe('corrupted and partial saves', () => {
  it('falls back to defaults on invalid JSON', () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, '{not json');
    expect(loadSave(storage)).toEqual(defaultSave());
  });

  it('falls back on a non-object payload', () => {
    expect(validateSave(42)).toEqual(defaultSave());
    expect(validateSave(null)).toEqual(defaultSave());
  });

  it('keeps valid fields and repairs the rest', () => {
    const save = validateSave({
      unlocked: [true, true],
      muted: false,
      stamps: { '1': [true, false, true], '2': 'nope' },
      bestTimes: { '1': 1200, '2': -4, '3': 'fast' },
      letters: 3.7,
    });
    expect(save.unlocked).toEqual([true, true, false, false]);
    expect(save.muted).toBe(false);
    expect(save.stamps['1']).toEqual([true, false, true]);
    expect(save.stamps['2']).toEqual([false, false, false]);
    expect(save.bestTimes).toEqual({ '1': 1200 });
    expect(save.letters).toBe(3);
  });

  it('never throws when storage itself fails', () => {
    const broken: StorageLike = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
      removeItem() {},
    };
    expect(loadSave(broken)).toEqual(defaultSave());
    expect(() => writeSave(defaultSave(), broken)).not.toThrow();
  });
});

describe('progression', () => {
  it('unlocks the next stage and keeps the best time and stamps', () => {
    let save = defaultSave();
    save = recordStageClear(save, 1, 65000, [true, false, false], 4);
    expect(isStageUnlocked(save, 2)).toBe(true);
    expect(save.bestTimes['1']).toBe(65000);
    expect(stampCount(save, 1)).toBe(1);
    expect(save.letters).toBe(4);

    save = recordStageClear(save, 1, 70000, [false, true, false], 5);
    expect(save.bestTimes['1']).toBe(65000);
    expect(save.stamps['1']).toEqual([true, true, false]);
    expect(save.letters).toBe(5);

    save = recordStageClear(save, 1, 50000, [false, false, true], 5);
    expect(save.bestTimes['1']).toBe(50000);
    expect(totalStamps(save)).toBe(3);
  });

  it('honours the unlock-all testing toggle', () => {
    const save = { ...defaultSave(), unlockAll: true };
    expect(isStageUnlocked(save, 4)).toBe(true);
  });

  it('totals letters across stages instead of keeping the best single stage', () => {
    let save = defaultSave();
    save = recordStageClear(save, 1, 1000, [false, false, false], 4);
    save = recordStageClear(save, 2, 1000, [false, false, false], 3);
    expect(save.letters).toBe(7);

    // Replaying stage 1 with a better haul replaces its share, not adds it.
    save = recordStageClear(save, 1, 900, [false, false, false], 5);
    expect(save.letters).toBe(8);
  });
});
