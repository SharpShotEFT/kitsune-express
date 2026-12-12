/**
 * Pure player movement step: acceleration, gravity, variable jump, coyote
 * time, jump buffering, wall slide/jump and the eight-directional Scarf Dash.
 * No DOM, no rendering - the same step runs in the browser and in tests.
 */

import {
  approach,
  clamp,
} from '../engine/math';
import {
  groundedAt,
  moveAndCollide,
  type Body,
  type Rect,
  type TileMap,
  wallAt,
} from '../engine/collision';

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  /** True only on the frame the jump key went down. */
  jumpPressed: boolean;
  dash: boolean;
  /** True only on the frame the dash key went down. */
  dashPressed: boolean;
}

export interface PlayerState extends Body {
  facing: 1 | -1;
  onGround: boolean;
  coyote: number;
  jumpBuffer: number;
  jumping: boolean;
  wallDir: -1 | 0 | 1;
  wallSliding: boolean;
  dashCharges: number;
  dashTimer: number;
  dashing: boolean;
  dashDirX: number;
  dashDirY: number;
  dashCooldown: number;
  controlLock: number;
  hp: number;
  invuln: number;
  hurtFlash: number;
  landTimer: number;
  /** -1 fully squashed, 0 neutral, 1 stretched. */
  squash: number;
}

export interface PhysicsWorld {
  map: TileMap;
  solids?: readonly Rect[];
}

export const CONSTANTS = {
  gravity: 980,
  maxFall: 390,
  runSpeed: 112,
  groundAccel: 1100,
  groundDecel: 1400,
  airAccel: 720,
  airDecel: 340,
  jumpVelocity: -268,
  jumpCutVelocity: -88,
  coyoteTime: 0.1,
  jumpBufferTime: 0.12,
  wallSlideSpeed: 62,
  wallJumpX: 165,
  wallJumpY: -246,
  wallJumpLock: 0.14,
  dashSpeed: 310,
  dashDuration: 0.14,
  dashEndSpeed: 120,
  dashCooldown: 0.1,
  maxHp: 3,
  invulnTime: 1,
  stompBounce: -200,
  lanternBounce: -320,
  droneBounce: -240,
  hitKnockback: 150,
  hitStun: 0.25,
  playerWidth: 10,
  playerHeight: 14,
} as const;

export const EMPTY_INPUT: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  jumpPressed: false,
  dash: false,
  dashPressed: false,
};

export function createPlayerState(x: number, y: number): PlayerState {
  return {
    x,
    y,
    w: CONSTANTS.playerWidth,
    h: CONSTANTS.playerHeight,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    coyote: 0,
    jumpBuffer: 0,
    jumping: false,
    wallDir: 0,
    wallSliding: false,
    dashCharges: 1,
    dashTimer: 0,
    dashing: false,
    dashDirX: 0,
    dashDirY: 0,
    dashCooldown: 0,
    controlLock: 0,
    hp: CONSTANTS.maxHp,
    invuln: 0,
    hurtFlash: 0,
    landTimer: 0,
    squash: 0,
  };
}

export function playerRect(p: PlayerState): Rect {
  return { x: p.x, y: p.y, w: p.w, h: p.h };
}

/** True when the dash key would start a dash on this step. */
export function canStartDash(p: PlayerState, input: InputState): boolean {
  return input.dashPressed && p.dashCharges > 0 && !p.dashing && p.dashCooldown <= 0;
}

/**
 * True when the player is dashing now or starts one this step. Callers that
 * decide what the dash passes through (cracked walls) must ask before the step
 * runs, not read p.dashing after it.
 */
export function dashActive(p: PlayerState, input: InputState): boolean {
  return p.dashing || canStartDash(p, input);
}

/**
 * Advance the player one fixed step. `dt` is expected to be the game's fixed
 * timestep; results stay stable for dt <= 1/60.
 */
export function stepPlayer(
  p: PlayerState,
  input: InputState,
  world: PhysicsWorld,
  dt: number,
): void {
  const solids = world.solids ?? [];

  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.controlLock = Math.max(0, p.controlLock - dt);
  p.landTimer = Math.max(0, p.landTimer - dt);
  p.squash = approach(p.squash, 0, dt * 5);

  if (p.onGround) p.coyote = CONSTANTS.coyoteTime;
  else p.coyote = Math.max(0, p.coyote - dt);
  p.jumpBuffer = input.jumpPressed
    ? CONSTANTS.jumpBufferTime
    : Math.max(0, p.jumpBuffer - dt);

  const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

  const wallLeft = wallAt(p, -1, world.map, solids);
  const wallRight = wallAt(p, 1, world.map, solids);
  p.wallDir = wallLeft ? -1 : wallRight ? 1 : 0;

  if (canStartDash(p, input)) {
    let dx = moveX;
    let dy = moveY;
    if (dx === 0 && dy === 0) dx = p.facing;
    const length = Math.hypot(dx, dy) || 1;
    p.dashing = true;
    p.dashCharges -= 1;
    p.dashTimer = CONSTANTS.dashDuration;
    p.dashDirX = dx / length;
    p.dashDirY = dy / length;
    p.jumping = false;
    if (p.dashDirX !== 0) p.facing = p.dashDirX > 0 ? 1 : -1;
  }

  if (p.dashing) {
    p.dashTimer -= dt;
    p.vx = p.dashDirX * CONSTANTS.dashSpeed;
    p.vy = p.dashDirY * CONSTANTS.dashSpeed;
    if (p.dashTimer <= 0) {
      p.dashing = false;
      p.dashCooldown = CONSTANTS.dashCooldown;
      p.vx *= 0.4;
      p.vy = p.dashDirY < 0 ? -CONSTANTS.dashEndSpeed * 0.5 : Math.min(p.vy, CONSTANTS.dashEndSpeed);
    }
  } else {
    if (p.controlLock <= 0) {
      if (moveX !== 0) {
        const accel = p.onGround ? CONSTANTS.groundAccel : CONSTANTS.airAccel;
        p.vx = approach(p.vx, moveX * CONSTANTS.runSpeed, accel * dt);
        p.facing = moveX > 0 ? 1 : -1;
      } else {
        const decel = p.onGround ? CONSTANTS.groundDecel : CONSTANTS.airDecel;
        p.vx = approach(p.vx, 0, decel * dt);
      }
    }

    p.vy = Math.min(p.vy + CONSTANTS.gravity * dt, CONSTANTS.maxFall);

    p.wallSliding = false;
    if (!p.onGround && p.wallDir !== 0 && p.vy > 0 && moveX === p.wallDir) {
      p.vy = Math.min(p.vy, CONSTANTS.wallSlideSpeed);
      p.wallSliding = true;
    }

    if (p.jumpBuffer > 0) {
      if (p.coyote > 0) {
        p.vy = CONSTANTS.jumpVelocity;
        p.jumping = true;
        p.squash = 0.7;
        p.coyote = 0;
        p.jumpBuffer = 0;
      } else if (p.wallDir !== 0) {
        p.vy = CONSTANTS.wallJumpY;
        p.vx = -p.wallDir * CONSTANTS.wallJumpX;
        p.facing = p.wallDir === 1 ? -1 : 1;
        p.controlLock = CONSTANTS.wallJumpLock;
        p.jumping = true;
        p.squash = 0.7;
        p.jumpBuffer = 0;
      }
    }

    if (p.jumping && !input.jump && p.vy < CONSTANTS.jumpCutVelocity) {
      p.vy = CONSTANTS.jumpCutVelocity;
      p.jumping = false;
    }
    if (p.vy >= 0) p.jumping = false;
  }

  const wasGround = p.onGround;
  const result = moveAndCollide(p, p.vx * dt, p.vy * dt, world.map, solids);

  if (result.hitX) p.vx = 0;
  if (result.hitY) {
    if (result.onGround) {
      if (!wasGround) {
        p.landTimer = 0.14;
        p.squash = -0.8;
      }
      p.vy = 0;
    } else if (result.hitCeiling) {
      p.vy = 0;
    }
  }

  // End a dash that ran into a wall or the floor before the ground refresh
  // below, so a dash into the ground still gets its charge back.
  if (p.dashing && (result.hitX || result.hitY)) {
    p.dashing = false;
    p.dashTimer = 0;
    if (result.hitX) p.vx = 0;
    if (result.hitY) p.vy = 0;
  }

  p.onGround =
    result.onGround || (p.vy >= 0 && groundedAt(p, world.map, solids));
  if (p.onGround) {
    if (p.vy > 0) p.vy = 0;
    // One dash charge comes back while touching ground: on landing, and after
    // a ground dash ends (the old wasGround check never refreshed those).
    if (!p.dashing) p.dashCharges = 1;
  }

  p.hp = clamp(p.hp, 0, CONSTANTS.maxHp);
}

/** One dash charge is the maximum; this restores it. */
export function restoreDash(p: PlayerState): void {
  p.dashCharges = 1;
}
