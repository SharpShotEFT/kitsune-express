/**
 * Stage 3 - Storm Belltower. A twilight climb through the tower's works:
 * rotating gear platforms, crumbling ledges and timed lantern chains, up past
 * clock faces to the bell chamber. Three Golden Stamps: two walled up behind
 * cracked stone, one on the high gallery.
 *
 * Authored as 20-wide chunks stamped from rectangles, because a tall tower is
 * far easier to read as "this ledge here, that shaft there" than as 28 rows of
 * dots per chunk.
 */

import { COLORS } from '../ui/theme';
import type { EntitySpawn, EntityType, LevelDef } from './types';

interface ChunkEntity {
  type: EntityType;
  tx: number;
  ty: number;
  props?: Record<string, number | string | boolean>;
}

/** Inclusive tile rectangle: left, top, right, bottom, tile character. */
type Block = [number, number, number, number, string?];

interface Chunk {
  blocks: Block[];
  entities?: ChunkEntity[];
}

const CHUNK_W = 20;
const HEIGHT = 28;
const TILE = 16;

const chunks: Chunk[] = [
  // 0 - Tower base: the Postmaster's card, then the climb begins.
  {
    blocks: [[0, 25, 19, 27]],
    entities: [{ type: 'letter', tx: 6, ty: 24 }],
  },
  // 1 - First stair of ledges up the left wall.
  {
    blocks: [
      [0, 25, 8, 27],
      [4, 23, 8, 23],
      [10, 21, 14, 21],
      [16, 19, 19, 19],
    ],
    entities: [
      { type: 'beetle', tx: 7, ty: 24 },
      { type: 'letter', tx: 12, ty: 20 },
    ],
  },
  // 2 - A gear crank lifts to the gallery, then a crumbling bridge.
  {
    blocks: [
      [0, 19, 4, 19],
      [9, 14, 13, 14],
    ],
    entities: [
      { type: 'gearPlatform', tx: 7, ty: 18, props: { orbit: 48, speed: 1.1 } },
      ...[14, 15, 16, 17].map((tx) => ({ type: 'crumbleTile' as const, tx, ty: 13 })),
      { type: 'letter', tx: 11, ty: 13 },
    ],
  },
  // 3 - Clockwork stair; a drone patrols the middle span.
  {
    blocks: [
      [0, 14, 3, 14],
      [6, 12, 9, 12],
      [12, 10, 15, 10],
      [17, 8, 19, 8],
      [16, 6, 16, 6, 'C'],
    ],
    entities: [
      { type: 'letter', tx: 7, ty: 11 },
      { type: 'drone', tx: 14, ty: 9 },
      { type: 'crackedWall', tx: 18, ty: 7 },
      { type: 'stamp', tx: 18, ty: 7, props: { id: 's3-stamp-1', hidden: true } },
    ],
  },
  // 4 - Second gear, up to a high ledge and another breaking span.
  {
    blocks: [
      [0, 8, 3, 8],
      [9, 5, 13, 5],
      [5, 4, 5, 4, 'G'],
      [8, 4, 8, 4, 'G'],
    ],
    entities: [
      { type: 'gearPlatform', tx: 6, ty: 7, props: { orbit: 32, speed: 1 } },
      ...[14, 15, 16, 17].map((tx) => ({ type: 'crumbleTile' as const, tx, ty: 4 })),
      { type: 'letter', tx: 11, ty: 4 },
    ],
  },
  // 5 - Timed lantern chain over the shaft: bounce on the beat.
  {
    blocks: [
      [0, 5, 4, 5],
      [12, 5, 19, 5],
    ],
    entities: [
      { type: 'lantern', tx: 6, ty: 3, props: { cycle: 3.2, phase: 0 } },
      { type: 'lantern', tx: 8, ty: 3, props: { cycle: 3.2, phase: 1.1 } },
      { type: 'lantern', tx: 10, ty: 3, props: { cycle: 3.2, phase: 2.2 } },
      { type: 'letter', tx: 15, ty: 4 },
    ],
  },
  // 6 - Crumbling ledges with a drone posted over the middle.
  {
    blocks: [
      [0, 5, 3, 5],
      [8, 5, 11, 5],
      [16, 5, 19, 5],
    ],
    entities: [
      ...[4, 5, 6, 7, 12, 13, 14, 15].map((tx) => ({ type: 'crumbleTile' as const, tx, ty: 4 })),
      { type: 'drone', tx: 10, ty: 3 },
      { type: 'letter', tx: 9, ty: 4 },
    ],
  },
  // 7 - Third gear up to the bell gallery and the last stamp.
  {
    blocks: [
      [0, 5, 4, 5],
      [10, 2, 14, 2],
      [17, 5, 19, 5],
    ],
    entities: [
      { type: 'gearPlatform', tx: 7, ty: 5, props: { orbit: 32, speed: 1 } },
      { type: 'stamp', tx: 12, ty: 1, props: { id: 's3-stamp-3' } },
    ],
  },
  // 8 - Checkpoint and a walled stamp in the bell works.
  {
    blocks: [
      [0, 5, 19, 5],
      [13, 3, 19, 3],
    ],
    entities: [
      { type: 'crackedWall', tx: 10, ty: 4 },
      { type: 'stamp', tx: 10, ty: 4, props: { id: 's3-stamp-2', hidden: true } },
      { type: 'letter', tx: 15, ty: 2 },
    ],
  },
  // 9 - Bell chamber and the goal post.
  {
    blocks: [
      [0, 5, 8, 5],
      [10, 3, 19, 3],
      [12, 1, 12, 1, 'C'],
      [17, 1, 17, 1, 'C'],
    ],
    entities: [
      { type: 'letter', tx: 3, ty: 4 },
      { type: 'goalPost', tx: 6, ty: 4 },
    ],
  },
];

function chunkRows(chunk: Chunk, index: number): string[] {
  const grid = Array.from({ length: HEIGHT }, () => Array<string>(CHUNK_W).fill('.'));
  for (const [x0, y0, x1, y1, ch = 'S'] of chunk.blocks) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || x >= CHUNK_W || y < 0 || y >= HEIGHT) {
          throw new Error(`Stage 3 chunk ${index} block out of bounds at ${x},${y}`);
        }
        grid[y][x] = ch;
      }
    }
  }
  return grid.map((row) => row.join(''));
}

function buildRows(source: Chunk[]): string[] {
  const perChunk = source.map((chunk, index) => chunkRows(chunk, index));
  const rows: string[] = [];
  for (let y = 0; y < HEIGHT; y++) rows.push(perChunk.map((chunk) => chunk[y]).join(''));
  return rows;
}

function buildEntities(source: Chunk[]): EntitySpawn[] {
  const out: EntitySpawn[] = [];
  source.forEach((chunk, index) => {
    for (const entity of chunk.entities ?? []) out.push({ ...entity, tx: entity.tx + index * CHUNK_W });
  });
  return out;
}

export const STAGE_3: LevelDef = {
  id: 3,
  name: 'Storm Belltower',
  subtitle: 'Twilight clockwork climb',
  backdrop: 'storm-belltower-bg.jpg',
  music: 'stage3',
  tileSize: TILE,
  width: CHUNK_W * chunks.length,
  height: HEIGHT,
  rows: buildRows(chunks),
  playerStart: { tx: 2, ty: 24 },
  checkpoints: [
    { tx: 102, ty: 4 },
    { tx: 163, ty: 4 },
  ],
  entities: buildEntities(chunks),
  intro: [
    {
      speaker: 'postmaster',
      portrait: 'postmaster-portrait.jpg',
      text: 'The storm bells are winding themselves again, Pip. The tower stairs are half clockwork and half rumor.',
    },
    {
      speaker: 'postmaster',
      portrait: 'postmaster-portrait.jpg',
      text: 'Ride the gears, mind the crumbling ledges, and bounce the lantern chains only while they burn.',
    },
    {
      speaker: 'kitsune',
      portrait: 'kitsune-portrait.jpg',
      text: 'Up the tower, then. I will ring the bells myself if I must.',
    },
  ],
  theme: {
    roof: COLORS.twilightViolet,
    timber: COLORS.brassDark,
    stone: COLORS.stone,
    accent: COLORS.gold,
    sky: COLORS.twilightViolet,
  },
};
