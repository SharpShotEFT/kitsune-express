/** Stage registry: the single source of truth for stage order and metadata. */

import type { LevelDef } from './types';
import { STAGE_1 } from './stage1';
import { STAGE_2 } from './stage2';
import { STAGE_3 } from './stage3';
import { STAGE_4 } from './stage4';

export const LEVELS: readonly LevelDef[] = [STAGE_1, STAGE_2, STAGE_3, STAGE_4];

export const STAGE_COUNT = LEVELS.length;

export function getLevel(id: number): LevelDef | undefined {
  return LEVELS.find((level) => level.id === id);
}

export function getLevelByIndex(index: number): LevelDef | undefined {
  return LEVELS[index];
}
