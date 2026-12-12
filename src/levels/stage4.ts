/**
 * Stage 4 - Clockwork Airship. A single-screen arena on the airship deck: the
 * Conductor hovers over his furnace in the middle, steam vents line the deck
 * and two side ledges give the fox somewhere to stand above the sweep.
 *
 * The fight itself is owned by boss.ts and driven by the play scene; this map
 * only places the arena, the vents and the Conductor.
 */

import { COLORS } from '../ui/theme';
import type { LevelDef } from './types';

const W = 30;
const H = 17;
const SKY = '.'.repeat(W);
const DECK = '#'.repeat(W);

export const STAGE_4: LevelDef = {
  id: 4,
  name: 'Clockwork Airship',
  subtitle: 'The Conductor awaits',
  backdrop: 'airship-boss-bg.jpg',
  music: 'boss',
  tileSize: 16,
  width: W,
  height: H,
  rows: [
    ...Array(11).fill(SKY),
    '..====..................====..',
    SKY,
    ...Array(4).fill(DECK),
  ],
  playerStart: { tx: 8, ty: 12 },
  checkpoints: [],
  entities: [
    { type: 'conductor', tx: 15, ty: 8 },
    ...[6, 10, 14, 19, 23].map((tx) => ({ type: 'steamVent' as const, tx, ty: 12 })),
    // Three Golden Stamps, one per ledge and one on the deck, so a full clear
    // can reach the 12/12 the Victory screen shows.
    { type: 'stamp', tx: 4, ty: 10, props: { id: 'stamp-1' } },
    { type: 'stamp', tx: 25, ty: 10, props: { id: 'stamp-2' } },
    { type: 'stamp', tx: 2, ty: 12, props: { id: 'stamp-3' } },
  ],
  intro: [
    {
      speaker: 'postmaster',
      portrait: 'postmaster-portrait.jpg',
      text: 'The mail-airship has gone rogue. The Conductor is aboard, so mind the steam and give him back his own coal.',
    },
  ],
  theme: {
    roof: COLORS.brassDark,
    timber: COLORS.timber,
    stone: COLORS.stone,
    accent: COLORS.gold,
    sky: COLORS.twilightViolet,
  },
  boss: true,
};
