/** Brass clockwork beetle: patrols a ledge, turns at walls and drops. */

import { COLORS } from '../../ui/theme';
import { hurtPlayer, resolveEnemyContact, stompBounce } from '../rules';
import { circle, Entity, gear, shape, type EntityHost } from './base';

export class Beetle extends Entity {
  private vx = -24;
  private anim = 0;
  private stun = 0;

  constructor(x: number, y: number) {
    super(x, y, 14, 12);
  }

  update(dt: number, host: EntityHost): void {
    this.anim += dt;
    if (this.stun > 0) {
      this.stun -= dt;
      if (this.stun <= 0) this.dead = true;
      return;
    }

    const nextX = this.x + this.vx * dt;
    const aheadX = this.vx > 0 ? nextX + this.w + 1 : nextX - 1;
    const midY = this.y + this.h / 2;
    const floorY = this.y + this.h + 2;
    if (host.isSolidAt(aheadX, midY) || !host.isSolidAt(aheadX, floorY)) {
      this.vx = -this.vx;
    } else {
      this.x = nextX;
    }

    const contact = resolveEnemyContact(host.player, { ...this.rect, stompable: true });
    if (contact === 'stomp') {
      stompBounce(host.player);
      this.stun = 0.14;
      host.playSfx('stomp');
      host.spawnParticles('spark', this.x + this.w / 2, this.y, 6);
      host.shake(2, 0.12);
      host.hitStop(0.06);
    } else if (contact === 'hurt') {
      hurtPlayer(host.player, this.x + this.w / 2);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const bob = Math.sin(this.anim * 10) * 0.5;
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2 + bob;
    // legs
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      const legX = cx + i * 4;
      const swing = Math.sin(this.anim * 12 + i) * 1.5;
      g.beginPath();
      g.moveTo(legX, cy + 3);
      g.lineTo(legX + swing, cy + 7);
      g.stroke();
    }
    shape(g, this.x + 1, this.y + 3 + bob, this.w - 2, this.h - 4, COLORS.brass, 5);
    circle(g, cx, cy, 4.5, COLORS.brassDark, COLORS.ink);
    gear(g, cx, cy, 3, 7, this.anim * 4, COLORS.gold);
    circle(g, cx + (this.vx > 0 ? 2.5 : -2.5), cy - 1.5, 1.1, COLORS.ink, null);
  }
}
