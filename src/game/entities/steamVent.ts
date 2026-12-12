/**
 * Steam vent hazard for the airship arena. The boss sweep triggers one vent at
 * a time: a short hiss warns the player, then the plume erupts and hurts
 * anything standing in it.
 */

import { rectsOverlap, type Rect } from '../../engine/collision';
import { COLORS } from '../../ui/theme';
import { hurtPlayer } from '../rules';
import { Entity, shape, type EntityHost } from './base';

const WARN_TIME = 0.4;
const PLUME_TIME = 0.9;
export const PLUME_HEIGHT = 40;

export class SteamVent extends Entity {
  private warn = 0;
  private plume = 0;
  private t = 0;

  constructor(x: number, y: number) {
    super(x, y, 18, 8);
  }

  get warning(): boolean {
    return this.warn > 0;
  }

  get erupting(): boolean {
    return this.plume > 0;
  }

  get plumeRect(): Rect {
    return { x: this.x + 2, y: this.y - PLUME_HEIGHT, w: this.w - 4, h: PLUME_HEIGHT };
  }

  /** The sweep event: hiss first, then erupt. Ignored while a cycle is running. */
  trigger(): void {
    if (this.plume > 0 || this.warn > 0) return;
    this.warn = WARN_TIME;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    if (this.warn > 0) {
      this.warn -= dt;
      if (this.warn <= 0) {
        this.warn = 0;
        this.plume = PLUME_TIME;
        host.playSfx('bounce');
      }
      return;
    }
    if (this.plume > 0) {
      this.plume -= dt;
      if (rectsOverlap(host.player, this.plumeRect)) {
        hurtPlayer(host.player, this.x + this.w / 2);
      }
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    // Brass grate bolted to the deck.
    shape(g, this.x, this.y, this.w, this.h, COLORS.brass, 2);
    g.fillStyle = COLORS.ink;
    for (let i = 0; i < 3; i++) g.fillRect(this.x + 3 + i * 5, this.y + 2, 2.5, 4);
    g.fillStyle = COLORS.brassDark;
    g.fillRect(this.x, this.y + this.h - 2, this.w, 2);

    if (this.warn > 0) {
      // Hissing puffs before the blast.
      const k = 1 - this.warn / WARN_TIME;
      g.globalAlpha = 0.35 + k * 0.35;
      g.fillStyle = COLORS.parchment;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(this.x + this.w / 2 + Math.sin(this.t * 18 + i) * 3, this.y - 3 - i * 4 - k * 4, 3 - i * 0.6, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      return;
    }

    if (this.plume > 0) {
      const life = this.plume / PLUME_TIME;
      g.globalAlpha = 0.28 * life;
      g.fillStyle = COLORS.lanternGlow;
      g.fillRect(this.x + 2, this.y - PLUME_HEIGHT, this.w - 4, PLUME_HEIGHT);
      g.globalAlpha = 1;
      for (let i = 0; i < 5; i++) {
        const y = this.y - 5 - i * 7;
        const r = 6 - i * 0.8;
        g.globalAlpha = (0.8 - i * 0.13) * life;
        g.fillStyle = i < 2 ? COLORS.parchment : COLORS.parchmentShade;
        g.beginPath();
        g.arc(this.x + this.w / 2 + Math.sin(this.t * 10 + i) * 3, y, r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }
}
