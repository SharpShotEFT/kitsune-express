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

const SCARF_SEGMENTS = 9;
const SCARF_LENGTH = 3.1;
/** Segments from the knot outward; the first is hidden under the neck wrap. */
const SCARF_WRAP_SEGMENTS = 1;
/**
 * Velocity drag per second: a segment keeps e^-SCARF_DRAG of its speed after
 * one second. Applied as exp(-SCARF_DRAG * dt) so settling does not depend on
 * the fixed step, and wind accelerations reach a terminal speed of a /
 * SCARF_DRAG instead of being capped by a per-tick factor.
 */
const SCARF_DRAG = 5;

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
    // Back of the neck: the tail streams away from the direction the fox faces.
    return { x: p.x + p.w / 2 - p.facing * 2, y: p.y + 4 };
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

    // Wind is an acceleration in px/s^2. It streams the scarf opposite facing
    // and opposite travel, with a gentle downward pull and a flutter ripple so
    // it never hangs limp against the body.
    const windX = -p.facing * 600 - p.vx * 2.4;
    const windY = 260 - p.vy * 0.5;
    const drag = Math.exp(-SCARF_DRAG * dt);
    const dt2 = dt * dt;

    for (let i = 1; i < this.scarf.length; i++) {
      const pt = this.scarf[i];
      const vx = (pt.x - pt.px) * drag;
      const vy = (pt.y - pt.py) * drag;
      const flutter = Math.sin(this.t * 9 + i * 0.8) * 160;
      pt.px = pt.x;
      pt.py = pt.y;
      pt.x += vx + windX * dt2;
      pt.y += vy + (windY + flutter) * dt2;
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

    // The trailing scarf goes behind the fox; the neck wrap is drawn over it below.
    this.drawScarfTrail(g);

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

    // The wrap sits at the neck, over the body and head, where the tail leaves it.
    this.drawScarfWrap(g);

    g.restore();
  }

  /**
   * The crimson tail, drawn behind the fox as one tapered ribbon with a
   * swallowtail end. Outlining it once avoids the ink of each segment crossing
   * the cloth of the next, which banded the trail when it was stroked per
   * segment.
   */
  private drawScarfTrail(g: CanvasRenderingContext2D): void {
    const first = SCARF_WRAP_SEGMENTS;
    const last = this.scarf.length - 1;
    if (last - first < 2) return;

    const left: { x: number; y: number }[] = [];
    const right: { x: number; y: number }[] = [];
    for (let i = first; i <= last; i++) {
      const prev = this.scarf[Math.max(first, i - 1)];
      const next = this.scarf[Math.min(last, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      // Wide at the neck, narrowing to a thin cloth end.
      const half = lerp(1.9, 0.55, (i - first) / (last - first));
      left.push({ x: this.scarf[i].x + nx * half, y: this.scarf[i].y + ny * half });
      right.push({ x: this.scarf[i].x - nx * half, y: this.scarf[i].y - ny * half });
    }

    const tip = this.scarf[last];
    const prev = this.scarf[last - 1];
    const dx = tip.x - prev.x;
    const dy = tip.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    // The middle of the end sits back from its corners: a swallowtail notch.
    const notch = Math.min(1.5, len * 0.5);

    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i++) g.lineTo(left[i].x, left[i].y);
    g.lineTo(tip.x - ux * notch, tip.y - uy * notch);
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
    g.closePath();
    const base = this.scarf[first];
    const grad = g.createLinearGradient(base.x, base.y, tip.x, tip.y);
    grad.addColorStop(0, COLORS.crimson);
    grad.addColorStop(1, COLORS.crimsonDark);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }

  /**
   * The collar and knot, in the fox's own (flipped, squashed) space so it hugs
   * the neck. Its centre matches the world anchor the tail hangs from.
   */
  private drawScarfWrap(g: CanvasRenderingContext2D): void {
    g.save();
    g.lineJoin = 'round';
    g.fillStyle = COLORS.crimson;
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(-2, -10, 4.1, 2.5, -0.2, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = COLORS.crimsonDark;
    g.lineWidth = 0.9;
    g.beginPath();
    g.ellipse(-2, -9.6, 2.9, 1.2, -0.2, 0.25, Math.PI - 0.25);
    g.stroke();
    // Knot with two short ends so the wrap reads as tied, not painted on.
    const flap = Math.sin(this.t * 8) * 0.9;
    g.strokeStyle = COLORS.crimson;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-3.2, -9.4);
    g.quadraticCurveTo(-5.2, -8.2 + flap, -5.4, -6.6);
    g.stroke();
    g.strokeStyle = COLORS.crimsonDark;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-3.2, -9.4);
    g.quadraticCurveTo(-4.6, -7.4 - flap, -4.2, -5.6);
    g.stroke();
    g.fillStyle = COLORS.crimsonDark;
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 0.7;
    g.beginPath();
    g.arc(-3.2, -9.4, 1.6, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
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
