/**
 * The Clockwork Conductor, drawn as an owl automaton. It owns the boss state
 * machine: it feeds it time, keeps the furnace hitbox the coal bombs aim for,
 * and hands the play scene the attack events the machine raises.
 */

import { rectsOverlap, type Rect } from '../../engine/collision';
import type { DialogLine } from '../../levels/types';
import { COLORS } from '../../ui/theme';
import {
  bossDefeated,
  createBossState,
  damageBoss,
  startBossFight,
  stepBoss,
  type BossEvent,
  type BossPhase,
  type BossState,
} from '../boss';
import { hurtPlayer } from '../rules';
import { circle, Entity, gear, shape, type EntityHost } from './base';

/** The boss's opening exchange, shown in the arena before the fight starts. */
export const CONDUCTOR_BANTER: DialogLine[] = [
  {
    speaker: 'conductor',
    portrait: 'conductor-portrait.jpg',
    text: 'Ah. The courier. You are late, and this airship is not a stop.',
  },
  {
    speaker: 'conductor',
    portrait: 'conductor-portrait.jpg',
    text: 'The furnace is hungry, and the express runs on schedule. Hand over the parcels.',
  },
  {
    speaker: 'kitsune',
    portrait: 'kitsune-portrait.jpg',
    text: 'I have one delivery left: this whole airship, back to the Postmaster.',
  },
  {
    speaker: 'conductor',
    portrait: 'conductor-portrait.jpg',
    text: 'Then stoke the fire, little fox. Mind the steam.',
  },
];

export class Conductor extends Entity {
  state: BossState = createBossState();
  private t = 0;
  private defeatTimer = 0;
  private smokeTimer = 0;
  private baseY: number;
  private events: BossEvent[] = [];

  constructor(x: number, y: number) {
    super(x, y, 34, 34);
    this.baseY = y;
  }

  get hp(): number {
    return this.state.hp;
  }

  get phase(): BossPhase {
    return this.state.phase;
  }

  get invulnerable(): boolean {
    return this.state.invuln > 0;
  }

  get defeated(): boolean {
    return bossDefeated(this.state);
  }

  /** The furnace mouth under the owl: a coal bomb reaching it is a hit. */
  get furnaceRect(): Rect {
    return { x: this.x + this.w / 2 - 13, y: this.y + 24, w: 26, h: 18 };
  }

  /** Called when the intro banter closes. */
  begin(): void {
    this.state = startBossFight(this.state);
  }

  /** One furnace hit. Returns false while invulnerable, in the intro or after defeat. */
  hit(amount = 1): boolean {
    const next = damageBoss(this.state, amount);
    if (next === this.state) return false;
    this.state = next;
    this.events.push({
      kind: next.phase === 'defeated' ? 'defeated' : 'phase',
      slot: 0,
      phase: next.phase,
    });
    return true;
  }

  drainEvents(): BossEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    if (this.defeated) {
      this.defeatTimer += dt;
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.3;
        host.spawnParticles('hit', this.x + this.w / 2, this.y + 6, 3);
      }
    }
    const bob = this.defeated ? 0 : Math.sin(this.t * 1.4) * 4;
    this.y = this.baseY + bob + Math.min(22, this.defeatTimer * 6);

    const { state, events } = stepBoss(this.state, dt);
    this.state = state;
    this.events.push(...events);

    if (!this.defeated && rectsOverlap(host.player, this.rect)) {
      hurtPlayer(host.player, this.x + this.w / 2);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const flap = Math.sin(this.t * 6) * 3;
    const invulnFlash = this.invulnerable && Math.sin(this.t * 30) > 0;

    // Wings behind the body.
    g.fillStyle = COLORS.brass;
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    for (const dir of [-1, 1] as const) {
      g.beginPath();
      g.moveTo(cx + dir * 7, cy - 3);
      g.quadraticCurveTo(cx + dir * 20, cy - 10 - flap, cx + dir * 21, cy + 4 + flap);
      g.quadraticCurveTo(cx + dir * 12, cy + 9, cx + dir * 6, cy + 5);
      g.closePath();
      g.fill();
      g.stroke();
    }

    // Body and waistcoat.
    shape(g, this.x + 8, this.y + 12, 18, 16, COLORS.twilightViolet, 7);
    g.fillStyle = COLORS.crimson;
    g.fillRect(cx - 4, this.y + 18, 8, 8);
    g.fillStyle = COLORS.gold;
    g.fillRect(cx - 1, this.y + 18, 2, 8);

    // Head.
    circle(g, cx, this.y + 10, 9, COLORS.parchmentShade);
    if (this.defeated) {
      g.strokeStyle = COLORS.ink;
      g.lineWidth = 1.5;
      for (const dir of [-1, 1] as const) {
        g.beginPath();
        g.moveTo(cx + dir * 4 - 2, this.y + 7);
        g.lineTo(cx + dir * 4 + 2, this.y + 11);
        g.moveTo(cx + dir * 4 + 2, this.y + 7);
        g.lineTo(cx + dir * 4 - 2, this.y + 11);
        g.stroke();
      }
    } else {
      for (const dir of [-1, 1] as const) {
        circle(g, cx + dir * 4, this.y + 9, 3.2, invulnFlash ? COLORS.white : COLORS.gold);
        g.fillStyle = COLORS.ink;
        g.beginPath();
        g.arc(cx + dir * 4 + 0.6, this.y + 9, 1.3, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = COLORS.brassDark;
    g.beginPath();
    g.moveTo(cx - 2.5, this.y + 13);
    g.lineTo(cx + 2.5, this.y + 13);
    g.lineTo(cx, this.y + 17);
    g.closePath();
    g.fill();

    // Conductor's hat.
    g.fillStyle = COLORS.ink;
    g.fillRect(cx - 11, this.y + 1, 22, 3);
    g.fillRect(cx - 7, this.y - 4, 14, 6);
    g.fillStyle = COLORS.gold;
    g.fillRect(cx - 7, this.y + 0, 14, 1.5);

    // Furnace belly: the target.
    const glow = this.defeated ? 0 : 0.5 + Math.sin(this.t * 9) * 0.3;
    shape(g, this.x + 6, this.y + 24, 22, 15, COLORS.brass, 3);
    g.fillStyle = COLORS.ink;
    g.fillRect(this.x + 9, this.y + 27, 16, 9);
    if (!this.defeated) {
      g.globalAlpha = 0.6 + glow * 0.4;
      g.fillStyle = this.invulnerable ? COLORS.tealSky : COLORS.foxOrange;
      for (let i = 0; i < 3; i++) {
        const fx = this.x + 12 + i * 4.5;
        const fh = 4 + Math.sin(this.t * 12 + i * 2) * 2 + glow * 2;
        g.beginPath();
        g.moveTo(fx, this.y + 35);
        g.lineTo(fx + 2, this.y + 35 - fh);
        g.lineTo(fx + 4, this.y + 35);
        g.closePath();
        g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = COLORS.gold;
      g.fillRect(this.x + 11, this.y + 33, 12, 2);
    } else {
      g.fillStyle = COLORS.brassDark;
      g.fillRect(this.x + 9, this.y + 27, 16, 9);
    }
    // Grate bars over the mouth.
    g.fillStyle = COLORS.brassDark;
    for (let i = 0; i < 4; i++) g.fillRect(this.x + 10 + i * 4, this.y + 27, 1.5, 9);
    g.fillStyle = COLORS.brassDark;
    g.fillRect(this.x + 8, this.y + 37, 18, 2);

    // Side gears.
    gear(g, this.x + 4, this.y + 25, 3.5, 7, this.t * (this.defeated ? 0.2 : 2), COLORS.brass);
    gear(g, this.x + 30, this.y + 25, 3.5, 7, -this.t * (this.defeated ? 0.2 : 2), COLORS.brass);

    if (this.defeated) {
      g.globalAlpha = 0.5;
      g.fillStyle = COLORS.stone;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(cx + Math.sin(this.t + i * 2) * 8, this.y - 2 - i * 6, 4 - i, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    } else if (this.invulnerable) {
      g.globalAlpha = 0.35 + Math.sin(this.t * 20) * 0.2;
      g.strokeStyle = COLORS.gold;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, this.y + 32, 16, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
  }
}
