/**
 * Stage 4 - Clockwork Airship (boss arena placeholder). The Conductor fight
 * itself is owned by boss.ts and the boss scene; this map is the arena floor
 * registered for later parts and the ?scene=boss debug hook.
 */

import { COLORS } from '../ui/theme';
import type { LevelDef } from './types';

const W = 32;
const H = 14;
const SKY = '.'.repeat(W);
const GROUND = '#'.repeat(W);

export const STAGE_4: LevelDef = {
  id: 4,
  name: 'Clockwork Airship',
  subtitle: 'The Conductor awaits',
  backdrop: 'airship-boss-bg.jpg',
  music: 'boss',
  tileSize: 16,
  width: W,
  height: H,
  rows: [...Array(10).fill(SKY), '................................', ...Array(3).fill(GROUND)],
  playerStart: { tx: 3, ty: 10 },
  checkpoints: [],
  entities: [
    { type: 'conductor', tx: 24, ty: 10 },
    { type: 'steamVent', tx: 12, ty: 10 },
    { type: 'steamVent', tx: 19, ty: 10 },
  ],
  intro: [
    {
      speaker: 'conductor',
      portrait: 'conductor-portrait.jpg',
      text: 'Tickets, please. The express does not stop for foxes.',
    },
  ],
  theme: {
    roof: COLORS.brassDark,
    timber: COLORS.brass,
    stone: COLORS.stone,
    accent: COLORS.gold,
    sky: COLORS.twilightViolet,
  },
  boss: true,
};
