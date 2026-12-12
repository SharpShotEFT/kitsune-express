/** Golden Stamp collectible, often hidden behind a cracked wall. */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { Entity, shape, type EntityHost } from './base';

export class Stamp extends Entity {
  hidden: boolean;
  private t = 0;

  constructor(x: number, y: number, id: string, hidden = false) {
    super(x, y, 14, 14);
    this.id = id;
    this.hidden = hidden;
  }

  reveal(): void {
    this.hidden = false;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    if (this.hidden) return;
    if (rectsOverlap(host.player, this.rect)) {
      this.dead = true;
      host.collectStamp(this.id);
      host.playSfx('stamp');
      host.spawnParticles('stamp', this.x + this.w / 2, this.y + this.h / 2, 12);
      host.shake(1.5, 0.15);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    if (this.hidden) return;
    const bob = Math.sin(this.t * 3) * 2;
    const x = this.x;
    const y = this.y + bob;
    g.globalAlpha = 0.35;
    g.fillStyle = COLORS.gold;
    g.beginPath();
    g.arc(x + this.w / 2, y + this.h / 2, 12, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    shape(g, x, y, this.w, this.h, COLORS.gold, 2, COLORS.brassDark);
    // perforated postage edge
    g.fillStyle = COLORS.parchment;
    for (let i = 0; i < 4; i++) {
      for (const [px, py] of [
        [x + 2 + i * 3.3, y],
        [x + 2 + i * 3.3, y + this.h],
        [x, y + 2 + i * 3.3],
        [x + this.w, y + 2 + i * 3.3],
      ]) {
        g.beginPath();
        g.arc(px, py, 0.9, 0, Math.PI * 2);
        g.fill();
      }
    }
    shape(g, x + 4, y + 4, this.w - 8, this.h - 8, COLORS.crimson, 1, COLORS.crimsonDark);
    g.fillStyle = COLORS.gold;
    g.font = 'bold 7px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('K', x + this.w / 2, y + this.h / 2 + 0.5);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
  }
}
