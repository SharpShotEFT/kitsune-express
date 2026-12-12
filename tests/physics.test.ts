import { describe, expect, it } from 'vitest';
import {
  CONSTANTS,
  createPlayerState,
  stepPlayer,
  type PlayerState,
} from '../src/game/physics';
import { DT, GROUND_TOP, REST_Y, input, makeMap, settle } from './helpers';

const flat = { map: makeMap() };

function landed(x = 32): PlayerState {
  const p = createPlayerState(x, REST_Y);
  settle(() => stepPlayer(p, input(), flat, DT));
  expect(p.onGround).toBe(true);
  return p;
}

/** Map whose ground stops after tile 3, so the player can walk off a ledge. */
const ledge = {
  map: makeMap(40, 12, 10, (tx, _ty, base) => (tx < 4 ? base : '.')),
};

function walkOffLedge(): PlayerState {
  const p = landed(32);
  let guard = 0;
  while (p.onGround && guard++ < 400) {
    stepPlayer(p, input({ right: true }), ledge, DT);
  }
  expect(p.onGround).toBe(false);
  return p;
}

describe('coyote time', () => {
  it('allows a jump shortly after walking off a ledge', () => {
    const p = walkOffLedge();
    stepPlayer(p, input({ right: true, jump: true, jumpPressed: true }), ledge, DT);
    expect(p.vy).toBeLessThan(0);
  });

  it('expires after the coyote window', () => {
    const p = walkOffLedge();
    for (let i = 0; i < 16; i++) stepPlayer(p, input({ right: true }), ledge, DT);
    stepPlayer(p, input({ right: true, jump: true, jumpPressed: true }), ledge, DT);
    expect(p.vy).toBeGreaterThan(0);
  });
});

describe('jump buffer', () => {
  it('jumps on landing when jump was pressed just before touchdown', () => {
    const p = createPlayerState(32, REST_Y - 12);
    p.vy = 180;
    stepPlayer(p, input({ jump: true, jumpPressed: true }), flat, DT);
    let guard = 0;
    while (!p.onGround && guard++ < 40) stepPlayer(p, input({ jump: true }), flat, DT);
    expect(p.onGround).toBe(true);
    stepPlayer(p, input({ jump: true }), flat, DT);
    expect(p.vy).toBeLessThan(0);
  });
});

describe('variable jump height', () => {
  function apex(hold: boolean): number {
    const p = landed();
    let minY = p.y;
    stepPlayer(p, input({ jump: true, jumpPressed: true }), flat, DT);
    for (let i = 0; i < 160; i++) {
      stepPlayer(p, input({ jump: hold }), flat, DT);
      minY = Math.min(minY, p.y);
    }
    return minY;
  }

  it('a held jump goes higher than a tapped jump', () => {
    const held = apex(true);
    const tapped = apex(false);
    expect(held).toBeLessThan(tapped - 10);
  });
});

describe('wall slide and wall jump', () => {
  const wallMap = {
    map: makeMap(40, 12, 10, (tx, ty, base) =>
      tx === 5 && ty < 10 ? '#' : base,
    ),
  };

  it('detects a wall beside the player', () => {
    const p = createPlayerState(5 * 16 - 11, 120);
    stepPlayer(p, input(), wallMap, DT);
    expect(p.wallDir).toBe(1);
  });

  it('jumps up and away from the wall', () => {
    const p = createPlayerState(5 * 16 - 11, 120);
    stepPlayer(p, input(), wallMap, DT);
    stepPlayer(p, input({ jump: true, jumpPressed: true }), wallMap, DT);
    expect(p.vy).toBeLessThan(0);
    expect(p.vx).toBeLessThan(0);
  });

  it('caps fall speed while pressing into the wall', () => {
    const p = createPlayerState(5 * 16 - 11, 120);
    p.vy = 300;
    stepPlayer(p, input({ right: true }), wallMap, DT);
    expect(p.vy).toBeLessThanOrEqual(CONSTANTS.wallSlideSpeed + 1);
  });
});

describe('scarf dash', () => {
  it('spends the charge and moves in the chosen direction', () => {
    const p = landed();
    stepPlayer(p, input({ up: true, right: true, dash: true, dashPressed: true }), flat, DT);
    expect(p.dashing).toBe(true);
    expect(p.dashCharges).toBe(0);
    expect(p.dashDirX).toBeGreaterThan(0);
    expect(p.dashDirY).toBeLessThan(0);
  });

  it('keeps the charge after dashing along the ground', () => {
    const p = landed();
    stepPlayer(p, input({ right: true, dash: true, dashPressed: true }), flat, DT);
    expect(p.dashing).toBe(true);
    expect(p.dashCharges).toBe(0);
    let guard = 0;
    while (p.dashing && guard++ < 60) stepPlayer(p, input({ right: true }), flat, DT);
    expect(p.onGround).toBe(true);
    expect(p.dashCharges).toBe(1);
  });

  it('refreshes the charge after dashing into the ground', () => {
    const p = createPlayerState(32, REST_Y - 20);
    p.vy = 100;
    stepPlayer(p, input({ down: true, dash: true, dashPressed: true }), flat, DT);
    expect(p.dashing).toBe(true);
    let guard = 0;
    while ((!p.onGround || p.dashing) && guard++ < 120) stepPlayer(p, input(), flat, DT);
    expect(p.onGround).toBe(true);
    expect(p.dashCharges).toBe(1);
  });

  it('refreshes on landing', () => {
    const p = createPlayerState(32, REST_Y - 40);
    p.dashCharges = 0;
    let guard = 0;
    while (!p.onGround && guard++ < 120) stepPlayer(p, input(), flat, DT);
    expect(p.onGround).toBe(true);
    expect(p.dashCharges).toBe(1);
  });
});

describe('gravity and ground', () => {
  it('falls and rests exactly on the ground', () => {
    const p = createPlayerState(32, 40);
    settle(() => stepPlayer(p, input(), flat, DT), 120);
    expect(p.y).toBeCloseTo(REST_Y, 1);
    expect(p.vy).toBe(0);
    expect(p.y + p.h).toBeCloseTo(GROUND_TOP, 1);
  });
});
