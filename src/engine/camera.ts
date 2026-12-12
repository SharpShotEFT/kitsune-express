/**
 * Camera with smooth follow, horizontal lookahead, level clamping and a
 * decaying shake used for stomps and boss hits.
 */

import { clamp, lerp } from './math';

export interface CameraBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export class Camera {
  x = 0;
  y = 0;
  width = 480;
  height = 270;
  private shakeTime = 0;
  private shakeDuration = 0;
  private shakeAmount = 0;
  private randSeed = 1;

  constructor(width = 480, height = 270) {
    this.width = width;
    this.height = height;
  }

  snapTo(x: number, y: number, bounds?: CameraBounds): void {
    this.x = x;
    this.y = y;
    if (bounds) this.clampTo(bounds);
  }

  follow(targetX: number, targetY: number, facing: number, dt: number, bounds?: CameraBounds): void {
    const lookahead = 30 * facing;
    const desiredX = targetX + lookahead - this.width / 2;
    const desiredY = targetY - this.height * 0.55;
    const smooth = 1 - Math.pow(0.0015, dt);
    this.x = lerp(this.x, desiredX, smooth);
    this.y = lerp(this.y, desiredY, smooth);
    if (bounds) this.clampTo(bounds);
  }

  clampTo(bounds: CameraBounds): void {
    this.x = clamp(this.x, bounds.minX, Math.max(bounds.minX, bounds.maxX));
    this.y = clamp(this.y, bounds.minY, Math.max(bounds.minY, bounds.maxY));
  }

  shake(amount: number, duration = 0.25): void {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeDuration = Math.max(this.shakeDuration, duration);
  }

  update(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) {
        this.shakeAmount = 0;
        this.shakeDuration = 0;
      }
    }
  }

  /** Offset to add to every world draw call. */
  offset(): { x: number; y: number } {
    if (this.shakeTime <= 0) return { x: -Math.round(this.x), y: -Math.round(this.y) };
    const falloff = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
    this.randSeed = (this.randSeed * 16807) % 2147483647;
    const rx = ((this.randSeed % 200) / 100 - 1) * this.shakeAmount * falloff;
    this.randSeed = (this.randSeed * 16807) % 2147483647;
    const ry = ((this.randSeed % 200) / 100 - 1) * this.shakeAmount * falloff;
    return { x: -Math.round(this.x + rx), y: -Math.round(this.y + ry) };
  }

  /** World point inside the camera view (with a margin). */
  visible(rect: { x: number; y: number; w: number; h: number }, margin = 32): boolean {
    return (
      rect.x + rect.w > this.x - margin &&
      rect.x < this.x + this.width + margin &&
      rect.y + rect.h > this.y - margin &&
      rect.y < this.y + this.height + margin
    );
  }
}
