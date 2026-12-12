/** Steam vent hazard for the airship arena: erupts on a cycle. */

import { COLORS } from '../../ui/theme';
import { rectsOverlap } from '../../engine/collision';
import { hurtPlayer } from '../rules';
import { Entity, shape, type EntityHost } from './base';

export class SteamVent extends Entity {
  private t = 0;
  private period = 2.4;
  private openFor = 0.9;

  constructor(x: number, y: number) {
    super(x, y, 18, 8);
  }

  get erupting(): boolean {
    const phase = this.t % this.period;
    return phase < this.openFor;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    if (!this.erupting) return;
    const plume = { x: this.x + 2, y: this.y - 34, w: this.w - 4, h: 34 };
    if (rectsOverlap(host.player, plume)) {
      hurtPlayer(host.player, this.x + this.w / 2);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    shape(g, this.x, this.y, this.w, this.h, COLORS.brass, 2);
    g.fillStyle = COLORS.ink;
    g.fillRect(this.x + 4, this.y + 2, this.w - 8, 3);
    if (this.erupting) {
      const k = (this.t % this.period) / this.openFor;
      g.globalAlpha = 0.7 * (1 - k * 0.5);
      g.fillStyle = COLORS.parchment;
      for (let i = 0; i < 4; i++) {
        const y = this.y - 6 - i * 8 - k * 12;
        g.beginPath();
        g.arc(this.x + this.w / 2 + Math.sin(this.t * 8 + i) * 3, y, 5 - i * 0.8, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }
}
