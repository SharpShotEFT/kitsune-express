/**
 * Pure gameplay rules: the stomp-versus-hurt decision, bounce pads, dash
 * refresh and player damage. Kept free of rendering so tests can drive it.
 */

import { type Rect, rectsOverlap } from '../engine/collision';
import { CONSTANTS, playerRect, restoreDash, type PlayerState } from './physics';

export type ContactResult = 'stomp' | 'hurt' | 'ignore';

export interface EnemyLike extends Rect {
  /** Defaults to true. */
  stompable?: boolean;
}

/**
 * Decide what touching an enemy means. Coming down onto its head is a stomp;
 * any other overlap hurts.
 */
export function resolveEnemyContact(player: PlayerState, enemy: EnemyLike): ContactResult {
  if (!rectsOverlap(playerRect(player), enemy)) return 'ignore';
  if (enemy.stompable === false) return 'hurt';
  const feet = player.y + player.h;
  const falling = player.vy > 0;
  const aboveHead = feet - enemy.y <= Math.max(8, enemy.h * 0.6);
  return falling && aboveHead ? 'stomp' : 'hurt';
}

export function refreshDash(player: PlayerState): void {
  restoreDash(player);
}

export function dashReady(player: PlayerState): boolean {
  return player.dashCharges > 0 && !player.dashing;
}

export function stompBounce(player: PlayerState): void {
  player.vy = CONSTANTS.stompBounce;
  player.jumping = false;
  refreshDash(player);
}

export function droneBounce(player: PlayerState): void {
  player.vy = CONSTANTS.droneBounce;
  player.jumping = false;
  refreshDash(player);
}

export function lanternBounce(player: PlayerState): void {
  player.vy = CONSTANTS.lanternBounce;
  player.jumping = false;
  refreshDash(player);
}

/**
 * Apply one hit. Returns false while the player is still invulnerable, so the
 * caller knows whether to play a hurt effect.
 */
export function hurtPlayer(player: PlayerState, fromX: number): boolean {
  if (player.invuln > 0) return false;
  player.hp = Math.max(0, player.hp - 1);
  player.invuln = CONSTANTS.invulnTime;
  player.hurtFlash = 0.25;
  player.dashing = false;
  player.vy = -170;
  player.vx = (player.x + player.w / 2 < fromX ? -1 : 1) * CONSTANTS.hitKnockback;
  player.controlLock = CONSTANTS.hitStun;
  return true;
}
