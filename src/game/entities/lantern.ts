/**
 * Red paper-lantern bounce pad: a strong bounce that refreshes the dash. With a
 * cycle it becomes a timed lantern, dark for part of every beat, so a row of
 * them with offset phases makes a chain the player must bounce in rhythm.
 */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { lanternBounce } from '../rules';
import { circle, Entity, shape, type EntityHost } from './base';

export interface LanternOptions {
  /** Seconds for a full light-to-dark cycle; 0 keeps the lantern always lit. */
  cycle?: number;
  /** Seconds into the cycle at spawn, to stagger a chain. */
  phase?: number;
}

export class Lantern extends Entity {
  private baseY: number;
  private t = 0;
  private cycle: number;
  private phase: number;

  constructor(x: number, y: number, options: LanternOptions = {}) {
    super(x, y, 14, 18);
    this.baseY = y;
    this.cycle = options.cycle ?? 0;
    this.phase = options.phase ?? 0;
  }

  /** 1 while lit, 0 while dark; a cycle of 0 is always lit. */
  lit(): number {
    if (this.cycle <= 0) return 1;
    const at = (((this.t + this.phase) % this.cycle) + this.cycle) % this.cycle;
    return at < this.cycle * 0.55 ? 1 : 0;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    this.y = this.baseY + Math.sin(this.t * 2.2) * 2;
    if (this.lit() <= 0) return;
    if (rectsOverlap(host.player, this.rect) && host.player.vy > -20) {
      lanternBounce(host.player);
      host.playSfx('bounce');
      host.spawnParticles('chime', this.x + this.w / 2, this.y + 4, 8);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const lit = this.lit();
    const flicker = 0.8 + Math.sin(this.t * 5) * 0.2;
    if (lit > 0) {
      g.globalAlpha = 0.5 * flicker;
      circle(g, cx, cy, 14, COLORS.lanternGlow, null);
      g.globalAlpha = 1;
    }
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx, this.y - 6);
    g.lineTo(cx, this.y + 2);
    g.stroke();
    g.globalAlpha = lit > 0 ? 1 : 0.45;
    shape(g, this.x + 2, this.y + 2, this.w - 4, this.h - 5, lit > 0 ? COLORS.crimson : COLORS.brassDark, 5);
    g.strokeStyle = COLORS.crimsonDark;
    for (let i = 1; i <= 2; i++) {
      const y = this.y + 2 + ((this.h - 5) * i) / 3;
      g.beginPath();
      g.moveTo(this.x + 3, y);
      g.lineTo(this.x + this.w - 3, y);
      g.stroke();
    }
    shape(g, this.x + 5, this.y + this.h - 3, 4, 3, COLORS.gold, 1);
    circle(g, cx, cy, 2.2, lit > 0 ? COLORS.gold : COLORS.brass, null);
    g.globalAlpha = 1;
  }
}
