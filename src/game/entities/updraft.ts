/** Wind updraft zone: lifts the player with visible streaks. */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { Entity, type EntityHost } from './base';

export class Updraft extends Entity {
  private t = 0;

  constructor(x: number, y: number, w = 32, h = 64) {
    super(x, y, w, h);
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    if (rectsOverlap(host.player, this.rect)) {
      host.player.vy = Math.max(host.player.vy - 1500 * dt, -150);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    g.strokeStyle = COLORS.tealSky;
    g.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const x = this.x + 4 + ((i * 7 + this.t * 20) % (this.w - 8));
      const phase = (this.t * 60 + i * 17) % this.h;
      const y = this.y + this.h - phase;
      g.globalAlpha = 0.35 + 0.3 * Math.sin(this.t * 3 + i);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 1.5, y - 10);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
}
