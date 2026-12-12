/** Glowing mail letter collectible. */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { Entity, shape, type EntityHost } from './base';

export class Letter extends Entity {
  private t = 0;

  constructor(x: number, y: number, id: string) {
    super(x, y, 12, 9);
    this.id = id;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    if (rectsOverlap(host.player, this.rect)) {
      this.dead = true;
      host.collectLetter(this.id);
      host.playSfx('collect');
      host.spawnParticles('chime', this.x + this.w / 2, this.y + this.h / 2, 6);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const bob = Math.sin(this.t * 2.4) * 1.5;
    const x = this.x;
    const y = this.y + bob;
    g.globalAlpha = 0.3 + Math.sin(this.t * 4) * 0.1;
    g.fillStyle = COLORS.gold;
    g.beginPath();
    g.arc(x + this.w / 2, y + this.h / 2, 9, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    shape(g, x, y, this.w, this.h, COLORS.parchment, 1);
    g.strokeStyle = COLORS.brassDark;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + 1, y + 1);
    g.lineTo(x + this.w / 2, y + this.h * 0.55);
    g.lineTo(x + this.w - 1, y + 1);
    g.stroke();
    g.fillStyle = COLORS.crimson;
    g.fillRect(x + this.w / 2 - 1.5, y + this.h * 0.55, 3, 2.5);
  }
}
