/**
 * Rotating gear platform: a brass gear on a crank arm. As the crank turns, the
 * platform's deck travels a circle and carries the player standing on it, so a
 * gear can be both a lift and a moving bridge.
 */

import { COLORS } from '../../ui/theme';
import { circle, Entity, gear, type EntityHost } from './base';
import { carry, standsOn } from './platformCarry';

export interface GearPlatformOptions {
  /** Drawn gear radius in pixels. */
  radius?: number;
  /** Crank radius in pixels; 0 (the default) keeps the gentle idle sway. */
  orbit?: number;
  /** Crank speed in radians per second. */
  speed?: number;
  /** Starting crank angle; the platform spawns at that point of the circle. */
  phase?: number;
}

export class GearPlatform extends Entity {
  private homeX: number;
  private pivotX: number;
  private pivotY: number;
  private radius: number;
  private orbit: number;
  private speed: number;
  private angle: number;
  private t = 0;
  private prevX: number;
  private prevY: number;

  constructor(x: number, y: number, options: GearPlatformOptions = {}) {
    const radius = options.radius ?? 24;
    super(x, y, radius * 2, 10);
    this.homeX = x;
    this.radius = radius;
    this.orbit = options.orbit ?? 0;
    this.speed = options.speed ?? 1.1;
    this.angle = options.phase ?? 0;
    // The pivot sits one crank radius from the spawn point, so a level always
    // places the deck exactly where the player should board it.
    const centerX = x + this.w / 2;
    const centerY = y + this.h / 2;
    this.pivotX = centerX - Math.sin(this.angle) * this.orbit;
    this.pivotY = centerY - Math.cos(this.angle) * this.orbit;
    this.prevX = x;
    this.prevY = y;
    this.solid = true;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    let nextX: number;
    let nextY: number;
    if (this.orbit > 0) {
      this.angle += this.speed * dt;
      nextX = this.pivotX + Math.sin(this.angle) * this.orbit - this.w / 2;
      nextY = this.pivotY + Math.cos(this.angle) * this.orbit - this.h / 2;
    } else {
      nextX = this.homeX + Math.sin(this.t * 0.8) * 20;
      nextY = this.y;
    }

    const dx = nextX - this.prevX;
    const dy = nextY - this.prevY;
    if (standsOn(host.player, this.rect)) carry(host.player, dx, dy);

    this.prevX = nextX;
    this.prevY = nextY;
    this.x = nextX;
    this.y = nextY;
  }

  draw(g: CanvasRenderingContext2D): void {
    const cx = this.x + this.w / 2;
    const hubY = this.y + this.radius;
    if (this.orbit > 0) {
      g.strokeStyle = COLORS.brassDark;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(this.pivotX, this.pivotY);
      g.lineTo(cx, hubY);
      g.stroke();
      circle(g, this.pivotX, this.pivotY, 3, COLORS.brassDark, COLORS.ink);
    }
    gear(g, cx, hubY, this.radius, 12, this.orbit > 0 ? this.angle : this.t, COLORS.brass);
    g.fillStyle = COLORS.brassDark;
    g.fillRect(this.x, this.y, this.w, 3);
    g.fillStyle = COLORS.gold;
    g.fillRect(this.x + 3, this.y, this.w - 6, 1);
  }
}
