/**
 * The Clockwork Conductor, drawn as an owl automaton. Boss behaviour lives in
 * src/game/boss.ts; this entity is the arena presence and contact hazard.
 */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { hurtPlayer } from '../rules';
import { circle, Entity, gear, shape, type EntityHost } from './base';

export class Conductor extends Entity {
  hp = 9;
  phase = 1;
  private t = 0;

  constructor(x: number, y: number) {
    super(x, y, 34, 34);
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    this.y += Math.sin(this.t * 1.5) * 0.2;
    if (rectsOverlap(host.player, this.rect)) {
      hurtPlayer(host.player, this.x + this.w / 2);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    shape(g, this.x + 4, this.y + 6, this.w - 8, this.h - 8, COLORS.twilightViolet, 10);
    // wings
    g.fillStyle = COLORS.brass;
    g.beginPath();
    g.moveTo(this.x + 4, cy);
    g.lineTo(this.x - 6, cy + 6);
    g.lineTo(this.x + 6, cy + 12);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(this.x + this.w - 4, cy);
    g.lineTo(this.x + this.w + 6, cy + 6);
    g.lineTo(this.x + this.w - 6, cy + 12);
    g.closePath();
    g.fill();
    // face
    circle(g, cx, cy - 2, 11, COLORS.parchmentShade, COLORS.ink);
    circle(g, cx - 4, cy - 3, 2.6, COLORS.gold, COLORS.ink);
    circle(g, cx + 4, cy - 3, 2.6, COLORS.gold, COLORS.ink);
    g.fillStyle = COLORS.ink;
    g.beginPath();
    g.arc(cx - 4, cy - 3, 1.1, 0, Math.PI * 2);
    g.arc(cx + 4, cy - 3, 1.1, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(cx - 2, cy + 3);
    g.lineTo(cx + 2, cy + 3);
    g.lineTo(cx, cy + 6);
    g.closePath();
    g.fillStyle = COLORS.brassDark;
    g.fill();
    gear(g, cx, this.y + this.h - 4, 4, 8, this.t * 2, COLORS.brass);
    g.fillStyle = COLORS.crimson;
    g.fillRect(cx - 8, this.y + 2, 16, 3);
    g.fillStyle = COLORS.ink;
    g.fillRect(cx - 9, this.y + 2, 3, 3);
  }
}
