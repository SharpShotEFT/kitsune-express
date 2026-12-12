/**
 * Hovering mail-drone: stompable, and every stomp in one airborne streak
 * bounces higher than the last while refreshing the dash.
 */

import { COLORS } from '../../ui/theme';
import { CONSTANTS, type PlayerState } from '../physics';
import { droneBounce, hurtPlayer, resolveEnemyContact } from '../rules';
import { circle, Entity, shape, type EntityHost } from './base';

/**
 * Chain height per player, keyed weakly so it disappears with the run. It
 * lives outside the entity because the chain spans several drones in a row.
 */
const chains = new WeakMap<PlayerState, number>();
const MAX_CHAIN = 4;
const CHAIN_BOOST = 18;

export function droneChain(player: PlayerState): number {
  return chains.get(player) ?? 0;
}

export function resetDroneChain(player: PlayerState): void {
  chains.delete(player);
}

export class Drone extends Entity {
  private baseX: number;
  private baseY: number;
  private t = 0;
  private stun = 0;

  constructor(x: number, y: number) {
    super(x, y, 16, 12);
    this.baseX = x;
    this.baseY = y;
  }

  update(dt: number, host: EntityHost): void {
    const p = host.player;
    if (p.onGround) resetDroneChain(p);
    this.t += dt;
    if (this.stun > 0) {
      this.stun -= dt;
      if (this.stun <= 0) this.dead = true;
      return;
    }
    this.x = this.baseX + Math.sin(this.t * 1.3) * 18;
    this.y = this.baseY + Math.sin(this.t * 2.6) * 5;

    const contact = resolveEnemyContact(p, { ...this.rect, stompable: true });
    if (contact === 'stomp') {
      const chain = Math.min(MAX_CHAIN, droneChain(p) + 1);
      chains.set(p, chain);
      droneBounce(p);
      // Each link in the chain pushes the bounce a little higher, capped so a
      // long chain stays inside the level's vertical spacing.
      p.vy = Math.min(p.vy, CONSTANTS.droneBounce - chain * CHAIN_BOOST);
      this.stun = 0.12;
      host.playSfx('stomp');
      host.spawnParticles('spark', this.x + this.w / 2, this.y, 6);
      host.hitStop(0.06);
    } else if (contact === 'hurt') {
      hurtPlayer(p, this.x + this.w / 2);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx - 5, cy - 2);
    g.lineTo(cx - 9, cy - 7);
    g.moveTo(cx + 5, cy - 2);
    g.lineTo(cx + 9, cy - 7);
    g.stroke();
    shape(g, this.x + 2, this.y + 2, this.w - 4, this.h - 3, COLORS.brass, 4);
    circle(g, cx, cy + 1, 3, COLORS.parchmentShade, COLORS.ink);
    g.fillStyle = COLORS.crimson;
    g.fillRect(cx - 2, cy, 4, 2);
    g.strokeStyle = COLORS.ink;
    const spin = Math.sin(this.t * 20) * 4;
    g.beginPath();
    g.moveTo(cx - 7, this.y - 1);
    g.lineTo(cx - 7 + spin, this.y - 5);
    g.moveTo(cx + 7, this.y - 1);
    g.lineTo(cx + 7 - spin, this.y - 5);
    g.stroke();
  }
}
