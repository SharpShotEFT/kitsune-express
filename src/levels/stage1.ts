/**
 * Stage 1 - Timber Roofs. Sunlit village rooftops with chimney wall-jumps,
 * lantern bounce pads, crumbling shingles, brass beetles and three Golden
 * Stamps hidden behind cracked walls.
 *
 * The stage is authored as 20x20 hand-drawn ASCII chunks concatenated
 * left to right, so each segment can be read and tuned on its own.
 */

import { COLORS } from '../ui/theme';
import type { EntitySpawn, EntityType, LevelDef } from './types';

interface ChunkEntity {
  type: EntityType;
  tx: number;
  ty: number;
  props?: Record<string, number | string | boolean>;
}

interface Chunk {
  rows: string[];
  entities?: ChunkEntity[];
}

const CHUNK_W = 20;
const HEIGHT = 20;
const TILE = 16;

const SKY = '.'.repeat(CHUNK_W);
const ROOF = '#'.repeat(CHUNK_W);
const GROUND = [ROOF, ROOF, ROOF, ROOF, ROOF, ROOF];

const chunks: Chunk[] = [
  // 0 - Start roof: the Postmaster's parcel card plays, one letter waits.
  {
    rows: [...Array(14).fill(SKY), ...GROUND],
    entities: [{ type: 'letter', tx: 8, ty: 12 }],
  },
  // 1 - First beetle and a small hop over a gap.
  {
    rows: [...Array(14).fill(SKY), '#########...########', ...GROUND.slice(1)],
    entities: [{ type: 'beetle', tx: 5, ty: 13 }],
  },
  // 2 - A wide gap crossed by bouncing off a paper lantern.
  {
    rows: [...Array(14).fill(SKY), '######......########', ...GROUND.slice(1)],
    entities: [{ type: 'lantern', tx: 9, ty: 12 }],
  },
  // 3 - Chimney shaft: wall-jump between timber towers to the high roof.
  {
    rows: [
      ...Array(7).fill(SKY),
      '.............#######',
      ...Array(5).fill('.....TT...TT.#######'),
      '..........TT.#######',
      ...GROUND,
    ],
    entities: [{ type: 'letter', tx: 8, ty: 8 }],
  },
  // 4 - Crumbling shingles over a gap; a beetle waits on the far side.
  {
    rows: [...Array(14).fill(SKY), '#####......#########', ...GROUND.slice(1)],
    entities: [
      ...[5, 6, 7, 8, 9, 10].map((tx) => ({ type: 'crumbleTile' as const, tx, ty: 13 })),
      { type: 'beetle', tx: 16, ty: 13 },
    ],
  },
  // 5 - Checkpoint and the first cracked wall with a hidden stamp.
  {
    rows: [...Array(10).fill(SKY), ...Array(4).fill('..............######'), ...GROUND],
    entities: [
      { type: 'crackedWall', tx: 12, ty: 13 },
      { type: 'stamp', tx: 12, ty: 13, props: { id: 's1-stamp-1', hidden: true } },
    ],
  },
  // 6 - Stepped roof with a letter on top, a beetle below and a lantern.
  {
    rows: [...Array(12).fill(SKY), '..........####......', '..........####......', ...GROUND],
    entities: [
      { type: 'beetle', tx: 5, ty: 13 },
      { type: 'letter', tx: 11, ty: 11 },
      { type: 'lantern', tx: 16, ty: 12 },
    ],
  },
  // 7 - Second chimney shaft, taller, with a letter at the top.
  {
    rows: [
      ...Array(6).fill(SKY),
      '..............######',
      ...Array(6).fill('.....TT...TT.#######'),
      '..........TT.#######',
      ...GROUND,
    ],
    entities: [{ type: 'letter', tx: 8, ty: 7 }],
  },
  // 8 - Second checkpoint and a walled alcove hiding a stamp.
  {
    rows: [...Array(10).fill(SKY), ...Array(4).fill('...............#####'), ...GROUND],
    entities: [
      { type: 'crackedWall', tx: 14, ty: 13 },
      { type: 'stamp', tx: 14, ty: 13, props: { id: 's1-stamp-2', hidden: true } },
    ],
  },
  // 9 - Plank platform, two beetles and a lantern.
  {
    rows: [...Array(12).fill(SKY), '......===...........', SKY, ...GROUND],
    entities: [
      { type: 'letter', tx: 7, ty: 11 },
      { type: 'beetle', tx: 6, ty: 13 },
      { type: 'beetle', tx: 10, ty: 13 },
      { type: 'lantern', tx: 15, ty: 12 },
    ],
  },
  // 10 - Last crumbling bridge and the third cracked wall.
  {
    rows: [...Array(14).fill(SKY), '#####....###########', ...GROUND.slice(1)],
    entities: [
      ...[5, 6, 7, 8].map((tx) => ({ type: 'crumbleTile' as const, tx, ty: 13 })),
      { type: 'beetle', tx: 12, ty: 13 },
      { type: 'crackedWall', tx: 15, ty: 13 },
      { type: 'stamp', tx: 15, ty: 13, props: { id: 's1-stamp-3', hidden: true } },
    ],
  },
  // 11 - Goal post and a last letter.
  {
    rows: [...Array(10).fill(SKY), ...Array(4).fill('..............###...'), ...GROUND],
    entities: [
      { type: 'letter', tx: 4, ty: 12 },
      { type: 'goalPost', tx: 8, ty: 13 },
    ],
  },
];

function buildRows(source: Chunk[]): string[] {
  if (source.length !== 12) throw new Error(`Stage 1 expects 12 chunks, got ${source.length}`);
  for (const [index, chunk] of source.entries()) {
    if (chunk.rows.length !== HEIGHT) {
      throw new Error(`Stage 1 chunk ${index} has ${chunk.rows.length} rows, expected ${HEIGHT}`);
    }
    for (const [row, line] of chunk.rows.entries()) {
      if (line.length !== CHUNK_W) {
        throw new Error(`Stage 1 chunk ${index} row ${row} is ${line.length} wide, expected ${CHUNK_W}: ${line}`);
      }
    }
  }
  const rows: string[] = [];
  for (let y = 0; y < HEIGHT; y++) {
    rows.push(source.map((chunk) => chunk.rows[y]).join(''));
  }
  return rows;
}

function buildEntities(source: Chunk[]): EntitySpawn[] {
  const out: EntitySpawn[] = [];
  source.forEach((chunk, index) => {
    for (const entity of chunk.entities ?? []) {
      out.push({ ...entity, tx: entity.tx + index * CHUNK_W });
    }
  });
  return out;
}

export const STAGE_1: LevelDef = {
  id: 1,
  name: 'Timber Roofs',
  subtitle: 'Sunlit village rooftops',
  backdrop: 'sky-rooftops-bg.jpg',
  music: 'stage1',
  tileSize: TILE,
  width: CHUNK_W * chunks.length,
  height: HEIGHT,
  rows: buildRows(chunks),
  playerStart: { tx: 2, ty: 13 },
  checkpoints: [
    { tx: 103, ty: 13 },
    { tx: 163, ty: 13 },
  ],
  entities: buildEntities(chunks),
  intro: [
    {
      speaker: 'postmaster',
      portrait: 'postmaster-portrait.jpg',
      text: 'Morning, Pip! The sky-mail will not deliver itself, and the Timber Roofs route is already late.',
    },
    {
      speaker: 'postmaster',
      portrait: 'postmaster-portrait.jpg',
      text: 'Mind the loose shingles, bounce off the paper lanterns, and stamp every parcel you find.',
    },
    {
      speaker: 'kitsune',
      portrait: 'kitsune-portrait.jpg',
      text: 'Stamps, letters, and home before tea. Leave it to me, Postmaster!',
    },
  ],
  theme: {
    roof: COLORS.roofRed,
    timber: COLORS.timber,
    stone: COLORS.stone,
    accent: COLORS.gold,
    sky: COLORS.tealSky,
  },
};
