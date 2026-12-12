/** Cracked wall: hidden stone that shatters when hit by a Scarf Dash. */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { Entity, shape, type EntityHost } from './base';

export class CrackedWall extends Entity {
  constructor(x: number, y: number, w = 32, h = 32) {
    super(x, y, w, h);
    this.solid = true;
  }

  update(_dt: number, host: EntityHost): void {
    // The play scene leaves cracked walls out of the player's solids while a
    // dash is active, so an overlap here can only come from that dash. The
    // dash flag itself is already cleared by the collision that stopped it.
    if (!rectsOverlap(host.player, this.rect)) return;
    this.dead = true;
    host.revealHiddenAt(this.x + this.w / 2, this.y + this.h / 2);
    host.spawnParticles('dust', this.x + this.w / 2, this.y + this.h / 2, 14);
    host.spawnParticles('spark', this.x + this.w / 2, this.y + this.h / 2, 6);
    host.shake(3, 0.2);
    host.playSfx('stomp');
  }

  draw(g: CanvasRenderingContext2D): void {
    shape(g, this.x, this.y, this.w, this.h, COLORS.stone, 2);
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    for (let row = 0; row < this.h / 8; row++) {
      const y = this.y + row * 8;
      g.beginPath();
      g.moveTo(this.x + 1, y);
      g.lineTo(this.x + this.w - 1, y);
      g.stroke();
      const offset = row % 2 === 0 ? 8 : 0;
      for (let x = this.x + offset; x < this.x + this.w; x += 16) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 8);
        g.stroke();
      }
    }
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(this.x + this.w * 0.45, this.y + 2);
    g.lineTo(this.x + this.w * 0.55, this.y + this.h * 0.4);
    g.lineTo(this.x + this.w * 0.4, this.y + this.h * 0.6);
    g.lineTo(this.x + this.w * 0.5, this.y + this.h - 2);
    g.stroke();
  }
}
