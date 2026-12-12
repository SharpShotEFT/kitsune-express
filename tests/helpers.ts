import type { TileMap } from '../src/engine/collision';
import type { InputState } from '../src/game/physics';

export const DT = 1 / 120;

export function input(over: Partial<InputState> = {}): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    jumpPressed: false,
    dash: false,
    dashPressed: false,
    ...over,
  };
}

/**
 * A tile map with an optional per-tile override. By default rows at or below
 * `groundRow` are solid.
 */
export function makeMap(
  width = 40,
  height = 12,
  groundRow = 10,
  override?: (tx: number, ty: number, base: string) => string,
): TileMap {
  const rows = Array.from({ length: height }, (_, ty) =>
    Array.from({ length: width }, (_, tx) => {
      const base = ty >= groundRow ? '#' : '.';
      return override ? override(tx, ty, base) : base;
    }).join(''),
  );
  return { width, height, tileSize: 16, rows };
}

export const GROUND_TOP = 10 * 16;
export const REST_Y = GROUND_TOP - 14;

export function settle(
  step: (i: number) => void,
  steps = 60,
): void {
  for (let i = 0; i < steps; i++) step(i);
}
