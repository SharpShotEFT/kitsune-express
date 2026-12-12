/**
 * Shared rider math for moving platforms. A platform carries the player by the
 * motion of its own top surface, so a cable car and an orbiting gear lift use
 * the same check and the same offset.
 */

import type { Rect } from '../../engine/collision';

export interface Rider extends Rect {
  vy: number;
}

/**
 * True when the body rests on the platform's top surface: horizontally
 * overlapping the deck and with its feet within a few pixels of it while not
 * moving upward.
 */
export function standsOn(body: Rider, platform: Rect, tolerance = 3): boolean {
  return (
    body.x + body.w > platform.x + 2 &&
    body.x < platform.x + platform.w - 2 &&
    Math.abs(body.y + body.h - platform.y) < tolerance &&
    body.vy >= 0
  );
}

/** Move a rider by the platform's motion for this step. */
export function carry(body: { x: number; y: number }, dx: number, dy: number): void {
  body.x += dx;
  body.y += dy;
}
