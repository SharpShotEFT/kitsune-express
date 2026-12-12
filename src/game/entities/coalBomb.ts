/**
 * Glowing coal bomb for the Conductor fight. This part is a self-contained
 * physics prop: later boss work wires it to the furnace hitbox.
 */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { hurtPlayer } from '../rules';
import { circle, Entity, type EntityHost } from './base';

export class CoalBomb extends Entity {
  vx = 0;
  vy = 0;
  private t = 0;
  private armed = true;

  constructor(x: number, y: number) {
    super(x, y, 14, 14);
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    this.vy = Math.min(this.vy + 700 * dt, 300);
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (host.isSolidAt(this.x + this.w / 2, this.y + this.h + 1)) {
      this.y -= this.vy * dt;
      this.vy = -this.vy * 0.35;
      this.vx *= 0.9;
    }

    if (this.armed && rectsOverlap(host.player, this.rect)) {
      if (host.player.dashing || host.player.vy > 0) {
        this.armed = false;
        this.vx = host.player.facing * 180;
        this.vy = -160;
        host.playSfx('bossHit');
        host.spawnParticles('spark', this.x + this.w / 2, this.y, 6);
      } else {
        hurtPlayer(host.player, this.x + this.w / 2);
      }
    }
    if (this.t > 8) this.dead = true;
  }

  draw(g: CanvasRenderingContext2D): void {
    const pulse = 0.6 + Math.sin(this.t * 10) * 0.4;
    g.globalAlpha = 0.4 * pulse;
    circle(g, this.x + this.w / 2, this.y + this.h / 2, 11, COLORS.lanternGlow, null);
    g.globalAlpha = 1;
    circle(g, this.x + this.w / 2, this.y + this.h / 2, 6, COLORS.ink, COLORS.ink);
    circle(g, this.x + this.w / 2 - 1.5, this.y + this.h / 2 - 1.5, 2.2, COLORS.danger, null);
  }
}
