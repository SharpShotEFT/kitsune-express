/** Moving steam cable-car: a solid platform that carries the player. */

import { COLORS } from '../../ui/theme';
import { Entity, shape, type EntityHost } from './base';
import { carry, standsOn } from './platformCarry';

export class CableCar extends Entity {
  private fromX: number;
  private toX: number;
  private t = 0;
  private prevX: number;
  private speed = 0.35;

  constructor(x: number, y: number, distance = 64) {
    super(x, y, 40, 10);
    this.fromX = x;
    this.toX = x + distance;
    this.prevX = x;
    this.solid = true;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt * this.speed;
    const k = (Math.sin(this.t * Math.PI * 2 - Math.PI / 2) + 1) / 2;
    const nextX = this.fromX + (this.toX - this.fromX) * k;
    const dx = nextX - this.prevX;
    if (standsOn(host.player, this.rect)) carry(host.player, dx, 0);
    this.prevX = nextX;
    this.x = nextX;
  }

  draw(g: CanvasRenderingContext2D): void {
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(this.x + 6, 0);
    g.lineTo(this.x + 6, this.y);
    g.moveTo(this.x + this.w - 6, 0);
    g.lineTo(this.x + this.w - 6, this.y);
    g.stroke();
    shape(g, this.x, this.y, this.w, this.h, COLORS.timber, 2);
    shape(g, this.x + 3, this.y + 2, this.w - 6, this.h - 5, COLORS.roofRed, 1);
    g.fillStyle = COLORS.brass;
    g.fillRect(this.x + this.w / 2 - 2, this.y + this.h - 2, 4, 3);
  }
}
