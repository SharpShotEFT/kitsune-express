/** Goal post with the Postmaster's pennant; touching it clears the stage. */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { Entity, shape, type EntityHost } from './base';

export class GoalPost extends Entity {
  private t = 0;

  constructor(x: number, y: number) {
    super(x, y, 14, 64);
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    if (rectsOverlap(host.player, this.rect)) host.reachGoal();
  }

  draw(g: CanvasRenderingContext2D): void {
    g.fillStyle = COLORS.timber;
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    g.fillRect(this.x + 5, this.y, 4, this.h);
    g.strokeRect(this.x + 5, this.y, 4, this.h);
    shape(g, this.x + 1, this.y + this.h - 6, 12, 6, COLORS.brass, 1);
    const wave = Math.sin(this.t * 4) * 2;
    g.beginPath();
    g.moveTo(this.x + 9, this.y + 3);
    g.lineTo(this.x + 30 + wave, this.y + 8);
    g.lineTo(this.x + 9, this.y + 16);
    g.closePath();
    g.fillStyle = COLORS.crimson;
    g.fill();
    g.strokeStyle = COLORS.crimsonDark;
    g.stroke();
    g.fillStyle = COLORS.gold;
    g.beginPath();
    g.arc(this.x + 7, this.y - 2, 3.5, 0, Math.PI * 2);
    g.fill();
  }
}
