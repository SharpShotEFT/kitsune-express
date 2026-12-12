/**
 * Persistence for Kitsune Express. The whole profile is one small JSON blob in
 * localStorage. Loading is defensive: a corrupted or hand-edited save falls
 * back to defaults instead of breaking the game.
 */

export const SAVE_KEY = 'kitsune-express-save-v1';

export interface SaveData {
  version: 1;
  /** Index 0 is stage 1; true means the stage is playable. */
  unlocked: boolean[];
  /** Per stage id, the three Golden Stamp slots. */
  stamps: Record<string, boolean[]>;
  /** Per stage id, best clear time in milliseconds. */
  bestTimes: Record<string, number>;
  /** Total mail letters collected across all stages. */
  letters: number;
  /** Per stage id, the best letter haul; `letters` totals these. */
  lettersByStage: Record<string, number>;
  muted: boolean;
  unlockAll: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STAGE_COUNT = 4;

export function defaultSave(): SaveData {
  return {
    version: 1,
    unlocked: Array.from({ length: STAGE_COUNT }, (_, i) => i === 0),
    stamps: {},
    bestTimes: {},
    letters: 0,
    lettersByStage: {},
    muted: true,
    unlockAll: false,
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const boolArray = (v: unknown, length: number): boolean[] =>
  Array.from({ length }, (_, i) => Array.isArray(v) && v[i] === true);

function numberRecord(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(v)) return out;
  for (const [key, value] of Object.entries(v)) {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) out[key] = value;
  }
  return out;
}

function stampsRecord(v: unknown): Record<string, boolean[]> {
  const out: Record<string, boolean[]> = {};
  if (!isRecord(v)) return out;
  for (const [key, value] of Object.entries(v)) {
    out[key] = boolArray(value, 3);
  }
  return out;
}

/** Coerce arbitrary parsed JSON into a usable SaveData. Never throws. */
export function validateSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!isRecord(raw)) return base;

  const rawUnlocked = raw.unlocked;
  const unlocked = Array.isArray(rawUnlocked)
    ? Array.from({ length: STAGE_COUNT }, (_, i) => rawUnlocked[i] === true)
    : base.unlocked;
  unlocked[0] = true;

  const lettersByStage = numberRecord(raw.lettersByStage);
  const stageLetters = Object.values(lettersByStage).reduce((sum, n) => sum + n, 0);
  const rawLetters =
    typeof raw.letters === 'number' && Number.isFinite(raw.letters) && raw.letters >= 0
      ? Math.floor(raw.letters)
      : 0;

  return {
    version: 1,
    unlocked,
    stamps: stampsRecord(raw.stamps),
    bestTimes: numberRecord(raw.bestTimes),
    // A profile written before lettersByStage existed keeps its stored total.
    letters: Math.max(stageLetters, rawLetters),
    lettersByStage,
    muted: typeof raw.muted === 'boolean' ? raw.muted : true,
    unlockAll: raw.unlockAll === true,
  };
}

export function loadSave(storage?: StorageLike): SaveData {
  const store = storage ?? safeLocalStorage();
  if (!store) return defaultSave();
  try {
    const text = store.getItem(SAVE_KEY);
    if (!text) return defaultSave();
    return validateSave(JSON.parse(text));
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData, storage?: StorageLike): void {
  const store = storage ?? safeLocalStorage();
  if (!store) return;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // A full or disabled storage must never take the game down.
  }
}

function safeLocalStorage(): StorageLike | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function isStageUnlocked(save: SaveData, stageId: number): boolean {
  if (save.unlockAll) return true;
  return save.unlocked[stageId - 1] === true;
}

export function stageStamps(save: SaveData, stageId: number): boolean[] {
  return save.stamps[String(stageId)] ?? [false, false, false];
}

export function stampCount(save: SaveData, stageId: number): number {
  return stageStamps(save, stageId).filter(Boolean).length;
}

export function totalStamps(save: SaveData): number {
  return Object.keys(save.stamps).reduce((sum, id) => sum + stampCount(save, Number(id)), 0);
}

/** Merge a finished run into the profile, unlocking the next stage. */
export function recordStageClear(
  save: SaveData,
  stageId: number,
  timeMs: number,
  stamps: boolean[],
  letters: number,
): SaveData {
  const next: SaveData = {
    ...save,
    unlocked: [...save.unlocked],
    stamps: { ...save.stamps },
    bestTimes: { ...save.bestTimes },
    lettersByStage: { ...save.lettersByStage },
  };
  const key = String(stageId);
  const previous = next.stamps[key] ?? [false, false, false];
  next.stamps[key] = previous.map((found, i) => found || stamps[i] === true);
  const best = next.bestTimes[key];
  if (best === undefined || timeMs < best) next.bestTimes[key] = Math.round(timeMs);
  // Each stage keeps its best haul and the profile totals them, so clearing
  // several stages adds up and replaying one never counts its letters twice.
  next.lettersByStage[key] = Math.max(next.lettersByStage[key] ?? 0, letters);
  const stageLetters = Object.values(next.lettersByStage).reduce((sum, n) => sum + n, 0);
  next.letters = Math.max(next.letters, stageLetters);
  if (stageId < STAGE_COUNT) next.unlocked[stageId] = true;
  return next;
}
