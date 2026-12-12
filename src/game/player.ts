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

const SCARF_POINTS = 6;
const SCARF_SEG_LEN = 2.7;
/**
 * Velocity drag per second: applied as exp(-SCARF_DRAG * dt) so settling does
 * not depend on the fixed step and vertical landings damp without sloshing.
 */
const SCARF_DRAG = 10;
/** Rest-pose spring rate (1/s) keeping the idle scarf lifted and readable. */
const SCARF_STIFFNESS = 5.5;
/** Max angular bend (radians) between adjacent segments; prevents J-hooks. */
const SCARF_MAX_BEND = 0.4;
/** Minimum backward x-ratio per segment so the cloth never folds onto Pip. */
const SCARF_MIN_BACK = 0.6;

export class PlayerRenderer {
  private scarf: ScarfPoint[] = [];
  private initialized = false;
  private lastFacing: 1 | -1 = 1;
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
    // Matches the back-of-neck knot in drawScarfWrap under current squash/stretch.
    return {
      x: p.x + p.w / 2 - p.facing * 3 * this.sx,
      y: p.y + p.h - 9.5 * this.sy,
    };
  }

  private resetScarf(p: PlayerState): void {
    const anchor = this.anchor(p);
    const back = -p.facing;
    this.scarf = Array.from({ length: SCARF_POINTS }, (_, i) => ({
      x: anchor.x + back * i * SCARF_SEG_LEN,
      y: anchor.y - i * 0.35,
      px: anchor.x + back * i * SCARF_SEG_LEN,
      py: anchor.y - i * 0.35,
    }));
    this.lastFacing = p.facing;
    this.initialized = true;
  }

  private updateScarf(p: PlayerState, dt: number): void {
    const anchor = this.anchor(p);
    if (!this.initialized || Math.hypot(anchor.x - this.scarf[0].x, anchor.y - this.scarf[0].y) > 40) {
      this.resetScarf(p);
    }

    const back = -p.facing;
    if (p.facing !== this.lastFacing) {
      for (const pt of this.scarf) {
        pt.px = pt.x;
        pt.py = pt.y;
      }
      this.lastFacing = p.facing;
    }

    // Keep segment centers at least 2 px above the feet line (strictly <=
    // player bottom - 1) so neither cloth nor outline clips into floor tiles.
    const maxY = p.y + p.h - 2;
    const drag = Math.exp(-SCARF_DRAG * dt);
    const dt2 = dt * dt;
    const maxVelStep = 260 * dt;
    const forwardSpeed = p.vx * p.facing;
    const windX = back * clamp(420 + forwardSpeed * 2.2, 200, 950);
    const windY = -75 + clamp(-p.vy * 0.55, -220, 200);
    const stiffBlend = (1 - Math.exp(-SCARF_STIFFNESS * dt)) * 0.5;

    for (let i = 1; i < SCARF_POINTS; i++) {
      const pt = this.scarf[i];
      const frac = i / (SCARF_POINTS - 1);
      let vx = (pt.x - pt.px) * drag;
      let vy = (pt.y - pt.py) * drag;
      const spd = Math.hypot(vx, vy);
      if (spd > maxVelStep) {
        vx = (vx / spd) * maxVelStep;
        vy = (vy / spd) * maxVelStep;
      }
      // Outward-traveling wave so flutter ripples from neck toward the tip.
      const flutterY = Math.sin(this.t * 10 - i * 1.15) * (95 + 120 * frac);
      pt.px = pt.x;
      pt.py = pt.y;
      pt.x += vx + windX * dt2;
      pt.y += vy + (windY + flutterY) * dt2;

      const restWave = Math.sin(this.t * 7.5 - i * 1.05) * (0.35 + 0.85 * frac);
      const restX = anchor.x + back * i * SCARF_SEG_LEN * 0.98;
      const restY = anchor.y - i * 0.35 + restWave;
      pt.x += (restX - pt.x) * stiffBlend;
      pt.y += (restY - pt.y) * stiffBlend;
    }

    this.scarf[0].x = anchor.x;
    this.scarf[0].y = anchor.y;
    this.scarf[0].px = anchor.x;
    this.scarf[0].py = anchor.y;

    for (let pass = 0; pass < 5; pass++) {
      this.scarf[0].x = anchor.x;
      this.scarf[0].y = anchor.y;
      const baseLen = Math.hypot(back, -0.14);
      let prevUx = back / baseLen;
      let prevUy = -0.14 / baseLen;

      for (let i = 0; i < SCARF_POINTS - 1; i++) {
        const a = this.scarf[i];
        const b = this.scarf[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        let ux = dist < 0.0001 ? prevUx : dx / dist;
        let uy = dist < 0.0001 ? prevUy : dy / dist;

        if (ux * back < SCARF_MIN_BACK) {
          ux = back * SCARF_MIN_BACK;
          const maxUy = Math.sqrt(1 - SCARF_MIN_BACK * SCARF_MIN_BACK);
          uy = clamp(uy, -maxUy, maxUy);
          const l = Math.hypot(ux, uy) || 1;
          ux /= l;
          uy /= l;
        }

        const cross = prevUx * uy - prevUy * ux;
        const dot = clamp(prevUx * ux + prevUy * uy, -1, 1);
        const angle = Math.atan2(cross, dot);
        const maxAngle = i === 0 ? 0.55 : SCARF_MAX_BEND;
        if (Math.abs(angle) > maxAngle) {
          const clamped = clamp(angle, -maxAngle, maxAngle);
          const c = Math.cos(clamped);
          const s = Math.sin(clamped);
          ux = prevUx * c - prevUy * s;
          uy = prevUx * s + prevUy * c;
        }

        b.x = a.x + ux * SCARF_SEG_LEN;
        b.y = a.y + uy * SCARF_SEG_LEN;

        if (b.y > maxY) {
          b.y = maxY;
          const clampedDy = b.y - a.y;
          const remSq = SCARF_SEG_LEN * SCARF_SEG_LEN - clampedDy * clampedDy;
          b.x = a.x + back * Math.sqrt(Math.max(0.01, remSq));
          if (b.py > maxY) b.py = maxY;
        }

        const fdx = b.x - a.x;
        const fdy = b.y - a.y;
        const fl = Math.hypot(fdx, fdy) || 1;
        prevUx = fdx / fl;
        prevUy = fdy / fl;
      }
    }
  }

  draw(g: CanvasRenderingContext2D, p: PlayerState): void {
    // Invulnerability blink.
    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) return;
    if (!this.initialized) this.resetScarf(p);

    const feetX = p.x + p.w / 2;
    const feetY = p.y + p.h;

    // Draw the fox tail first so the trailing scarf streams cleanly in front of
    // the bushy tail instead of disappearing behind it, while remaining behind
    // Pip's body and head.
    g.save();
    g.translate(feetX, feetY);
    g.scale(this.sx * p.facing, this.sy);
    g.lineWidth = 1;
    g.strokeStyle = COLORS.ink;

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
    g.restore();

    this.drawScarfTrail(g);

    g.save();
    g.translate(feetX, feetY);
    g.scale(this.sx * p.facing, this.sy);

    g.lineWidth = 1;
    g.strokeStyle = COLORS.ink;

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
   * The crimson tail, drawn as one tapered ribbon with a swallowtail end.
   * Outlining it once avoids ink lines banding across each cloth segment.
   */
  private drawScarfTrail(g: CanvasRenderingContext2D): void {
    const last = this.scarf.length - 1;
    if (last < 2) return;

    const left: { x: number; y: number }[] = [];
    const right: { x: number; y: number }[] = [];
    for (let i = 0; i <= last; i++) {
      const prev = this.scarf[Math.max(0, i - 1)];
      const next = this.scarf[Math.min(last, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const half = lerp(1.85, 1.05, i / last);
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
    const notch = Math.min(1.4, len * 0.45);

    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i++) g.lineTo(left[i].x, left[i].y);
    g.lineTo(tip.x - ux * notch, tip.y - uy * notch);
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
    g.closePath();
    const base = this.scarf[0];
    const grad = g.createLinearGradient(base.x, base.y, tip.x, tip.y);
    grad.addColorStop(0, COLORS.crimson);
    grad.addColorStop(0.65, COLORS.crimson);
    grad.addColorStop(1, COLORS.crimsonDark);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 0.75;
    g.stroke();
    g.restore();
  }

  /**
   * The collar and knot in Pip's local space so it hugs the neck cleanly.
   * The knot at (-3, -9.5) matches anchor(p) where the ribbon emerges.
   */
  private drawScarfWrap(g: CanvasRenderingContext2D): void {
    g.save();
    g.lineJoin = 'round';
    g.fillStyle = COLORS.crimson;
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 0.9;
    g.beginPath();
    g.ellipse(0.2, -9.2, 4.3, 1.9, -0.08, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = COLORS.crimsonDark;
    g.lineWidth = 0.8;
    g.beginPath();
    g.ellipse(0.2, -8.8, 3.1, 0.9, -0.08, 0.2, Math.PI - 0.2);
    g.stroke();
    g.fillStyle = COLORS.crimson;
    g.strokeStyle = COLORS.ink;
    g.lineWidth = 0.7;
    g.beginPath();
    g.arc(-3, -9.5, 1.35, 0, Math.PI * 2);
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
