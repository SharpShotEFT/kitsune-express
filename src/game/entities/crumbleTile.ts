/** Crumbling roof tile: shakes 0.5 s under the player, falls, returns after 3 s. */

import { COLORS } from '../../ui/theme';
import { Entity, shape, type EntityHost } from './base';

export class CrumbleTile extends Entity {
  private homeY: number;
  private shake = 0;
  private vy = 0;
  private respawn = 0;
  private offsetX = 0;

  constructor(x: number, y: number) {
    super(x, y, 16, 16);
    this.homeY = y;
    this.solid = true;
  }

  update(dt: number, host: EntityHost): void {
    if (this.respawn > 0) {
      this.respawn -= dt;
      if (this.respawn <= 0) {
        this.y = this.homeY;
        this.vy = 0;
        this.shake = 0;
        this.solid = true;
        this.offsetX = 0;
      }
      return;
    }

    const p = host.player;
    const standing =
      p.x + p.w > this.x + 1 &&
      p.x < this.x + this.w - 1 &&
      Math.abs(p.y + p.h - this.y) < 3 &&
      p.vy >= 0;

    if (standing) this.shake += dt;
    if (this.shake >= 0.5) {
      this.solid = false;
      this.vy = Math.min(this.vy + 700 * dt, 320);
      this.y += this.vy * dt;
      this.offsetX = Math.sin(this.y * 0.4) * 1.5;
      if (this.y > this.homeY + 180) {
        this.respawn = 3;
        this.y = this.homeY + 600;
      }
    } else {
      this.offsetX = this.shake > 0 ? Math.sin(this.shake * 90) * 1.2 : 0;
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    if (this.respawn > 0) {
      g.globalAlpha = 0.25;
      shape(g, this.x, this.homeY, this.w, this.h, COLORS.stone, 2, COLORS.ink);
      g.globalAlpha = 1;
      return;
    }
    const x = this.x + this.offsetX;
    shape(g, x, this.y, this.w, this.h, COLORS.roofRed, 2);
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + 2, this.y + 6);
    g.lineTo(x + 6, this.y + 9);
    g.lineTo(x + 4, this.y + 13);
    g.moveTo(x + 10, this.y + 3);
    g.lineTo(x + 9, this.y + 8);
    g.lineTo(x + 14, this.y + 11);
    g.stroke();
  }
}
