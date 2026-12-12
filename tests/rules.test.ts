import { describe, expect, it } from 'vitest';
import { CONSTANTS, createPlayerState } from '../src/game/physics';
import {
  dashReady,
  droneBounce,
  hurtPlayer,
  lanternBounce,
  refreshDash,
  resolveEnemyContact,
  stompBounce,
} from '../src/game/rules';

const enemy = { x: 32, y: 100, w: 14, h: 12 };

function playerAt(x: number, y: number) {
  return createPlayerState(x, y);
}

describe('stomp versus hurt', () => {
  it('ignores a non-overlapping enemy', () => {
    const p = playerAt(200, 200);
    expect(resolveEnemyContact(p, enemy)).toBe('ignore');
  });

  it('stomps when falling onto the enemy head', () => {
    const p = playerAt(34, 92);
    p.vy = 120;
    expect(resolveEnemyContact(p, enemy)).toBe('stomp');
  });

  it('hurts on a side hit', () => {
    const p = playerAt(25, 100);
    p.vy = 0;
    expect(resolveEnemyContact(p, enemy)).toBe('hurt');
  });

  it('hurts when touching a non-stompable enemy', () => {
    const p = playerAt(34, 92);
    p.vy = 120;
    expect(resolveEnemyContact(p, { ...enemy, stompable: false })).toBe('hurt');
  });
});

describe('bounce pads', () => {
  it('stomp bounces up and refreshes the dash', () => {
    const p = playerAt(0, 0);
    p.dashCharges = 0;
    stompBounce(p);
    expect(p.vy).toBe(CONSTANTS.stompBounce);
    expect(p.dashCharges).toBe(1);
  });

  it('lantern bounce is stronger than a stomp and refreshes the dash', () => {
    const p = playerAt(0, 0);
    p.dashCharges = 0;
    lanternBounce(p);
    expect(p.vy).toBe(CONSTANTS.lanternBounce);
    expect(p.vy).toBeLessThan(CONSTANTS.stompBounce);
    expect(p.dashCharges).toBe(1);
  });

  it('drone bounce refreshes the dash', () => {
    const p = playerAt(0, 0);
    p.dashCharges = 0;
    droneBounce(p);
    expect(p.dashCharges).toBe(1);
    expect(p.vy).toBe(CONSTANTS.droneBounce);
  });

  it('reports dash readiness', () => {
    const p = playerAt(0, 0);
    expect(dashReady(p)).toBe(true);
    p.dashCharges = 0;
    expect(dashReady(p)).toBe(false);
    refreshDash(p);
    expect(dashReady(p)).toBe(true);
  });
});

describe('hurtPlayer', () => {
  it('removes a heart, grants invulnerability and knocks back', () => {
    const p = playerAt(100, 100);
    expect(hurtPlayer(p, 120)).toBe(true);
    expect(p.hp).toBe(CONSTANTS.maxHp - 1);
    expect(p.invuln).toBeCloseTo(CONSTANTS.invulnTime, 5);
    expect(p.vx).toBeLessThan(0);
    expect(p.vy).toBeLessThan(0);
  });

  it('ignores hits during invulnerability', () => {
    const p = playerAt(100, 100);
    hurtPlayer(p, 0);
    const hp = p.hp;
    expect(hurtPlayer(p, 0)).toBe(false);
    expect(p.hp).toBe(hp);
  });
});
