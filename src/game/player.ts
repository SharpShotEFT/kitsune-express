/**
 * Pip the Fox Courier, drawn procedurally: squash-and-stretch body, expressive
 * ears and tail, and a multi-segment verlet scarf that flutters behind.
 */

import { COLORS } from '../ui/theme';
import { clamp, lerp } from '../engine/math';
import type { PlayerState } from './physics';

interface ScarfPoint {
  x: number;
  y: number;
  px: number;
  py: number;
}

const SCARF_SEGMENTS = 8;
const SCARF_LENGTH = 2.8;

export class PlayerRenderer {
  private scarf: ScarfPoint[] = [];
  private initialized = false;
  private sx = 1;
  private sy = 1;
  private t = 0;

  update(p: PlayerState, dt: number): void {
    this.t += dt;
    const targetSx = 1 - p.squash * 0.2;
    const targetSy = 1 + p.squash * 0.2;
    const blend = 1 - Math.pow(0.0001, dt);
    this.sx = lerp(this.sx, targetSx, blend);
    this.sy = lerp(this.sy, targetSy, blend);
    this.updateScarf(p, dt);
  }

  private anchor(p: PlayerState): { x: number; y: number } {
    return { x: p.x + p.w / 2 - p.facing * 1, y: p.y + 5 };
  }

  private updateScarf(p: PlayerState, dt: number): void {
    const anchor = this.anchor(p);
    if (!this.initialized) {
      this.scarf = Array.from({ length: SCARF_SEGMENTS }, (_, i) => ({
        x: anchor.x - p.facing * i * SCARF_LENGTH,
        y: anchor.y + i * 0.7,
        px: anchor.x - p.facing * i * SCARF_LENGTH,
        py: anchor.y + i * 0.7,
      }));
      this.initialized = true;
    }

    const windX = -p.facing * 30 - p.vx * 2.2;
    const windY = 130 - p.vy * 0.7;

    for (let i = 1; i < this.scarf.length; i++) {
      const pt = this.scarf[i];
      const vx = (pt.x - pt.px) * 0.86;
      const vy = (pt.y - pt.py) * 0.86;
      pt.px = pt.x;
      pt.py = pt.y;
      pt.x += vx + windX * dt * dt;
      pt.y += vy + windY * dt * dt;
    }
    this.scarf[0].x = anchor.x;
    this.scarf[0].y = anchor.y;

    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < this.scarf.length - 1; i++) {
        const a = this.scarf[i];
        const b = this.scarf[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - SCARF_LENGTH) / dist;
        if (i === 0) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
        }
      }
    }
  }

  draw(g: CanvasRenderingContext2D, p: PlayerState): void {
    // Invulnerability blink.
    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) return;

    this.drawScarf(g);

    const feetX = p.x + p.w / 2;
    const feetY = p.y + p.h;
    g.save();
    g.translate(feetX, feetY);
    g.scale(this.sx * p.facing, this.sy);

    g.lineWidth = 1;
    g.strokeStyle = COLORS.ink;

    // Tail
    const tailWave = Math.sin(this.t * 6 + p.vx * 0.05) * 2;
    g.beginPath();
    g.moveTo(-4, -6);
    g.quadraticCurveTo(-14, -8 + tailWave, -11, -15 + tailWave);
    g.quadraticCurveTo(-7, -14, -4, -9);
    g.closePath();
    g.fillStyle = COLORS.foxOrange;
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-11.5, -14.5 + tailWave);
    g.quadraticCurveTo(-9, -13, -7.5, -11);
    g.strokeStyle = COLORS.parchment;
    g.lineWidth = 2.5;
    g.stroke();
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;

    // Legs
    const run = Math.sin(this.t * (p.onGround ? 16 : 6)) * (p.onGround ? Math.min(1, Math.abs(p.vx) / 60) : 0.3);
    g.fillStyle = COLORS.crimsonDark;
    g.fillRect(-4, -4, 3, 4 + run);
    g.fillRect(1, -4, 3, 4 - run);

    // Body
    g.beginPath();
    g.moveTo(-5, -3);
    g.quadraticCurveTo(-6, -11, 0, -11);
    g.quadraticCurveTo(6, -11, 5, -3);
    g.quadraticCurveTo(0, 0, -5, -3);
    g.closePath();
    g.fillStyle = COLORS.foxOrange;
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-3, -4);
    g.quadraticCurveTo(0, -2, 3.5, -4);
    g.lineTo(3.5, -6);
    g.quadraticCurveTo(0, -5, -3, -6);
    g.closePath();
    g.fillStyle = COLORS.parchment;
    g.fill();

    // Satchel
    g.strokeStyle = COLORS.brassDark;
    g.beginPath();
    g.moveTo(-4, -10);
    g.lineTo(4, -5);
    g.stroke();
    g.fillStyle = COLORS.brass;
    g.fillRect(-5, -7, 5, 4);
    g.strokeStyle = COLORS.ink;
    g.strokeRect(-5, -7, 5, 4);

    // Head
    g.beginPath();
    g.arc(1, -13, 5, 0, Math.PI * 2);
    g.fillStyle = COLORS.foxOrange;
    g.fill();
    g.stroke();

    // Ears
    for (const [ex, tilt] of [
      [-2.5, -1],
      [4.5, 1],
    ] as const) {
      g.beginPath();
      g.moveTo(ex - 2, -15);
      g.lineTo(ex + tilt * 1.5, -22);
      g.lineTo(ex + 2, -16);
      g.closePath();
      g.fillStyle = COLORS.foxOrange;
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(ex - 1, -16);
      g.lineTo(ex + tilt, -20);
      g.lineTo(ex + 1, -16.5);
      g.closePath();
      g.fillStyle = COLORS.crimson;
      g.fill();
    }

    // Muzzle and eye
    g.beginPath();
    g.ellipse(4.5, -11.5, 2.6, 2, 0, 0, Math.PI * 2);
    g.fillStyle = COLORS.parchment;
    g.fill();
    g.stroke();
    g.fillStyle = COLORS.ink;
    g.beginPath();
    g.arc(6.5, -12, 0.9, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(2.6, -14.5, 1.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = COLORS.white;
    g.beginPath();
    g.arc(2.9, -14.8, 0.4, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  private drawScarf(g: CanvasRenderingContext2D): void {
    if (this.scarf.length < 2) return;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < this.scarf.length - 1; i++) {
      const a = this.scarf[i];
      const b = this.scarf[i + 1];
      const k = 1 - i / (this.scarf.length - 1);
      const width = 0.8 + k * 3.4;
      g.strokeStyle = COLORS.ink;
      g.lineWidth = width + 1.4;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.strokeStyle = i >= this.scarf.length - 3 ? COLORS.gold : COLORS.crimson;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    const tip = this.scarf[this.scarf.length - 1];
    g.fillStyle = COLORS.gold;
    g.beginPath();
    g.arc(tip.x, tip.y, 1.2, 0, Math.PI * 2);
    g.fill();
  }

  /** Dash after-image, drawn behind the fox while dashing. */
  drawDashTrail(g: CanvasRenderingContext2D, p: PlayerState): void {
    if (!p.dashing) return;
    g.globalAlpha = 0.25;
    g.fillStyle = COLORS.crimson;
    for (let i = 1; i <= 3; i++) {
      const x = p.x + p.w / 2 - p.dashDirX * i * 6;
      const y = p.y + p.h / 2 - p.dashDirY * i * 6;
      g.beginPath();
      g.arc(x, y, clamp(5 - i, 1, 5), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }
}
