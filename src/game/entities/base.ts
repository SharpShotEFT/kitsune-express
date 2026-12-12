/**
 * Shared plumbing for world entities. Entities are plain objects updated by
 * the play scene; the scene provides the host callbacks they may use.
 */

import type { Camera } from '../../engine/camera';
import type { Rect } from '../../engine/collision';
import type { PlayerState } from '../physics';
import { COLORS } from '../../ui/theme';

export type ParticleKind = 'dust' | 'spark' | 'chime' | 'leaf' | 'hit' | 'stamp';

export interface EntityHost {
  readonly player: PlayerState;
  readonly camera: Camera;
  readonly time: number;
  /** Solid world query in world pixels. */
  isSolidAt(px: number, py: number): boolean;
  spawnParticles(kind: ParticleKind, x: number, y: number, count?: number): void;
  playSfx(name: string): void;
  shake(amount: number, duration?: number): void;
  /** Freeze the simulation briefly for impact feel. */
  hitStop(seconds: number): void;
  refreshDash(): void;
  hurtPlayer(fromX: number): void;
  collectStamp(id: string): void;
  collectLetter(id: string): void;
  revealHiddenAt(x: number, y: number): void;
  reachGoal(): void;
}

export abstract class Entity {
  x: number;
  y: number;
  w: number;
  h: number;
  dead = false;
  /** Static entities that the player should stand on. */
  solid = false;
  id = '';

  constructor(x: number, y: number, w = 16, h = 16) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }

  get rect(): Rect {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  update(_dt: number, _host: EntityHost): void {}

  draw(_g: CanvasRenderingContext2D, _camera: Camera): void {}

  /** Called when the player overlaps a non-solid entity. */
  onPlayerTouch(_host: EntityHost): void {}
}

export const centerX = (e: Entity): number => e.x + e.w / 2;
export const centerY = (e: Entity): number => e.y + e.h / 2;

/** Rounded, ink-outlined shape used by every entity drawing. */
export function shape(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  radius = 3,
  stroke: string | null = COLORS.ink,
): void {
  const r = Math.min(radius, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.lineWidth = 1;
    g.strokeStyle = stroke;
    g.stroke();
  }
}

export function circle(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  fill: string,
  stroke: string | null = COLORS.ink,
): void {
  g.beginPath();
  g.arc(cx, cy, radius, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.lineWidth = 1;
    g.strokeStyle = stroke;
    g.stroke();
  }
}

/** Brass gear with square teeth, centred on (cx, cy). */
export function gear(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  teeth: number,
  rotation: number,
  fill: string = COLORS.brass,
): void {
  g.save();
  g.translate(cx, cy);
  g.rotate(rotation);
  g.fillStyle = fill;
  g.strokeStyle = COLORS.ink;
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.5) / teeth) * Math.PI * 2;
    const a2 = ((i + 1) / teeth) * Math.PI * 2;
    g.lineTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
    g.lineTo(Math.cos(a1) * (radius + 2.5), Math.sin(a1) * (radius + 2.5));
    g.lineTo(Math.cos(a2) * radius, Math.sin(a2) * radius);
  }
  g.closePath();
  g.fill();
  g.stroke();
  circle(g, 0, 0, radius * 0.35, COLORS.brassDark, null);
  g.restore();
}
