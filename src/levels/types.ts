/** The level format: ASCII tile maps plus entity spawn lists. */

import type { MusicTrack } from '../engine/audio';
import type { TileMap } from '../engine/collision';

export type EntityType =
  | 'beetle'
  | 'drone'
  | 'lantern'
  | 'cableCar'
  | 'crumbleTile'
  | 'updraft'
  | 'crackedWall'
  | 'stamp'
  | 'letter'
  | 'gearPlatform'
  | 'goalPost'
  | 'coalBomb'
  | 'steamVent'
  | 'conductor';

export interface EntitySpawn {
  type: EntityType;
  /** Tile column and row; entities are bottom-aligned inside the cell. */
  tx: number;
  ty: number;
  props?: Record<string, number | string | boolean>;
}

export interface DialogLine {
  speaker: 'postmaster' | 'kitsune' | 'conductor';
  portrait: string;
  text: string;
}

export interface LevelTheme {
  roof: string;
  timber: string;
  stone: string;
  accent: string;
  sky: string;
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  backdrop: string;
  music: MusicTrack;
  tileSize: number;
  width: number;
  height: number;
  rows: string[];
  playerStart: { tx: number; ty: number };
  checkpoints: { tx: number; ty: number }[];
  entities: EntitySpawn[];
  intro: DialogLine[];
  theme: LevelTheme;
  boss?: boolean;
}

export function levelTileMap(level: LevelDef): TileMap {
  return {
    width: level.width,
    height: level.height,
    tileSize: level.tileSize,
    rows: level.rows,
  };
}

export const levelWidthPx = (level: LevelDef): number => level.width * level.tileSize;
export const levelHeightPx = (level: LevelDef): number => level.height * level.tileSize;
