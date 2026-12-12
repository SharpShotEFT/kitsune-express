/**
 * Stage 2 - Windmill Aqueduct. Stone arches over the clouds, ferried by steam
 * cable cars and lifted by updrafts, with mail-drones patrolling the spans.
 * Three Golden Stamps: two walled up behind cracked stone, one on the high
 * windmill gallery.
 *
 * Authored as 20-wide chunks concatenated left to right, so each span can be
 * read and tuned on its own.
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
const STONE = 'S'.repeat(CHUNK_W);

const chunks: Chunk[] = [
  // 0 - Arrival span: the Postmaster's card plays, a letter waits on the deck.
  {
    rows: [...Array(17).fill(SKY), STONE, STONE, STONE],
    entities: [{ type: 'letter', tx: 8, ty: 16 }],
  },
  // 1 - First broken arch, a drone hovering over the gap.
  {
    rows: [...Array(17).fill(SKY), 'SSSSSSSSS...SSSSSSSS', 'SSSSSSSSS...SSSSSSSS', 'SSSSSSSSS...SSSSSSSS'],
    entities: [
      { type: 'drone', tx: 10, ty: 14 },
      { type: 'letter', tx: 4, ty: 16 },
    ],
  },
  // 2 - A drowned span crossed by two steam cable cars, one above the other.
  {
    rows: [...Array(17).fill(SKY), 'SSSSSS..............', 'SSSSSS..............', 'SSSSSS..............'],
    entities: [
      { type: 'cableCar', tx: 7, ty: 16, props: { distance: 160 } },
      { type: 'cableCar', tx: 12, ty: 13, props: { distance: 96 } },
      { type: 'drone', tx: 16, ty: 10 },
    ],
  },
  // 3 - The great windmill pillar: ride the updraft up and over it.
  {
    rows: [
      ...Array(4).fill(SKY),
      '.............W......',
      SKY,
      ...Array(11).fill('............SSSS....'),
      STONE,
      STONE,
      STONE,
    ],
    entities: [
      { type: 'updraft', tx: 9, ty: 16, props: { height: 192 } },
      { type: 'letter', tx: 13, ty: 5 },
    ],
  },
  // 4 - Cracking span: shingles give way over a drop, an arch overhead.
  {
    rows: [
      ...Array(12).fill(SKY),
      '.....AAAA...........',
      '.....AAAA...........',
      SKY,
      SKY,
      SKY,
      'SSSSSSSS.......SSSSS',
      'SSSSSSSS.......SSSSS',
      'SSSSSSSS.......SSSSS',
    ],
    entities: [
      ...[9, 10, 11, 12, 13].map((tx) => ({ type: 'crumbleTile' as const, tx, ty: 16 })),
      { type: 'beetle', tx: 17, ty: 16 },
    ],
  },
  // 5 - Checkpoint, then a walled alcove hiding the first stamp.
  {
    rows: [
      ...Array(15).fill(SKY),
      '...............SSSSS',
      '...............SSSSS',
      STONE,
      STONE,
      STONE,
    ],
    entities: [
      { type: 'crackedWall', tx: 12, ty: 16 },
      { type: 'stamp', tx: 12, ty: 16, props: { id: 's2-stamp-1', hidden: true } },
    ],
  },
  // 6 - Lantern under a gallery: bounce up for the letter.
  {
    rows: [
      ...Array(13).fill(SKY),
      '......SSSSSSSS......',
      '......SSSSSSSS......',
      '......SSSSSSSS......',
      SKY,
      STONE,
      STONE,
      STONE,
    ],
    entities: [
      { type: 'lantern', tx: 9, ty: 16 },
      { type: 'letter', tx: 10, ty: 12 },
      { type: 'beetle', tx: 3, ty: 16 },
    ],
  },
  // 7 - High gallery reachable only by updraft; a drone guards it.
  {
    rows: [
      ...Array(11).fill(SKY),
      '..........SSSSSSSSSS',
      '..........SSSSSSSSSS',
      '..........SSSSSSSSSS',
      SKY,
      SKY,
      SKY,
      STONE,
      STONE,
      STONE,
    ],
    entities: [
      { type: 'updraft', tx: 8, ty: 16, props: { height: 112 } },
      { type: 'letter', tx: 13, ty: 10 },
      { type: 'drone', tx: 14, ty: 8 },
    ],
  },
  // 8 - Second checkpoint and the second walled stamp.
  {
    rows: [
      ...Array(15).fill(SKY),
      '...............SSSSS',
      '...............SSSSS',
      STONE,
      STONE,
      STONE,
    ],
    entities: [
      { type: 'crackedWall', tx: 12, ty: 16 },
      { type: 'stamp', tx: 12, ty: 16, props: { id: 's2-stamp-2', hidden: true } },
    ],
  },
  // 9 - Tall updraft to the windmill gallery and the third stamp.
  {
    rows: [
      ...Array(7).fill(SKY),
      '....SSSSSSSSSSSS....',
      '....SSSSSSSSSSSS....',
      '....SSSSSSSSSSSS....',
      ...Array(7).fill(SKY),
      STONE,
      STONE,
      STONE,
    ],
    entities: [
      { type: 'updraft', tx: 17, ty: 16, props: { height: 192 } },
      { type: 'stamp', tx: 12, ty: 6, props: { id: 's2-stamp-3' } },
      { type: 'letter', tx: 6, ty: 6 },
    ],
  },
  // 10 - Last gap: a lantern bounce with a drone overhead.
  {
    rows: [
      ...Array(17).fill(SKY),
      'SSSSSSSSSS....SSSSSS',
      'SSSSSSSSSS....SSSSSS',
      'SSSSSSSSSS....SSSSSS',
    ],
    entities: [
      { type: 'lantern', tx: 11, ty: 16 },
      { type: 'drone', tx: 12, ty: 12 },
      { type: 'letter', tx: 4, ty: 16 },
    ],
  },
  // 11 - Goal span.
  {
    rows: [
      ...Array(12).fill(SKY),
      '.............SSSSSSS',
      '.............SSSSSSS',
      '.............SSSSSSS',
      '.............SSSSSSS',
      '.............SSSSSSS',
      STONE,
      STONE,
      STONE,
    ],
    entities: [
      { type: 'letter', tx: 4, ty: 16 },
      { type: 'goalPost', tx: 8, ty: 16 },
    ],
  },
];

function buildRows(source: Chunk[]): string[] {
  for (const [index, chunk] of source.entries()) {
    if (chunk.rows.length !== HEIGHT) {
      throw new Error(`Stage 2 chunk ${index} has ${chunk.rows.length} rows, expected ${HEIGHT}`);
    }
    for (const [row, line] of chunk.rows.entries()) {
      if (line.length !== CHUNK_W) {
        throw new Error(`Stage 2 chunk ${index} row ${row} is ${line.length} wide, expected ${CHUNK_W}: ${line}`);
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

export const STAGE_2: LevelDef = {
  id: 2,
  name: 'Windmill Aqueduct',
  subtitle: 'Stone arches over the clouds',
  backdrop: 'windmill-aqueduct-bg.jpg',
  music: 'stage2',
  tileSize: TILE,
  width: CHUNK_W * chunks.length,
  height: HEIGHT,
  rows: buildRows(chunks),
  playerStart: { tx: 2, ty: 16 },
  checkpoints: [
    { tx: 105, ty: 16 },
    { tx: 164, ty: 16 },
  ],
  entities: buildEntities(chunks),
  intro: [
    {
      speaker: 'postmaster',
      portrait: 'postmaster-portrait.jpg',
      text: 'The aqueduct winds are up today, Pip. Mind the gaps and let the cable cars do the walking.',
    },
    {
      speaker: 'postmaster',
      portrait: 'postmaster-portrait.jpg',
      text: 'Three parcels went missing up by the windmills. Their stamps are still out there.',
    },
    {
      speaker: 'kitsune',
      portrait: 'kitsune-portrait.jpg',
      text: 'Then I will bring them home, one arch at a time.',
    },
  ],
  theme: {
    roof: COLORS.stone,
    timber: COLORS.brass,
    stone: COLORS.stone,
    accent: COLORS.tealSky,
    sky: COLORS.tealSky,
  },
};
