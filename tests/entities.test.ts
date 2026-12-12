import { describe, expect, it } from 'vitest';
import { CONSTANTS, createPlayerState, dashActive, stepPlayer } from '../src/game/physics';
import { Beetle } from '../src/game/entities/beetle';
import { CableCar } from '../src/game/entities/cableCar';
import { CoalBomb } from '../src/game/entities/coalBomb';
import { CrackedWall } from '../src/game/entities/crackedWall';
import { Updraft } from '../src/game/entities/updraft';
import { Drone, droneChain, resetDroneChain } from '../src/game/entities/drone';
import { GearPlatform } from '../src/game/entities/gearPlatform';
import { Lantern } from '../src/game/entities/lantern';
import type { EntityHost } from '../src/game/entities/base';
import { createEntity, playerSolids } from '../src/scenes/play';
import { DT, input as makeInput, makeMap } from './helpers';

/** A host with no world and no side effects, enough to drive one entity. */
function makeHost(player: ReturnType<typeof createPlayerState>): EntityHost {
  return {
    player,
    camera: {} as EntityHost['camera'],
    time: 0,
    isSolidAt: () => false,
    spawnParticles: () => {},
    playSfx: () => {},
    shake: () => {},
    hitStop: () => {},
    refreshDash: () => {},
    hurtPlayer: () => {},
    collectStamp: () => {},
    collectLetter: () => {},
    revealHiddenAt: () => {},
    reachGoal: () => {},
  };
}

describe('mail-drone chain bounce', () => {
  it('refreshes the dash and bounces higher on each stomp in one streak', () => {
    const p = createPlayerState(100, 100);
    resetDroneChain(p);
    p.dashCharges = 0;
    p.vy = 100;
    const host = makeHost(p);

    const first = new Drone(100, 106);
    first.update(1 / 120, host);
    expect(p.dashCharges).toBe(1);
    expect(p.vy).toBeLessThan(CONSTANTS.droneBounce);
    expect(droneChain(p)).toBe(1);
    const firstBounce = p.vy;

    // The next drone is met before the player lands, so the chain grows.
    p.dashCharges = 0;
    p.vy = 100;
    const second = new Drone(100, 106);
    second.update(1 / 120, host);
    expect(p.dashCharges).toBe(1);
    expect(p.vy).toBeLessThan(firstBounce);
    expect(droneChain(p)).toBe(2);
  });

  it('starts the chain over once the player is back on the ground', () => {
    const p = createPlayerState(100, 100);
    p.onGround = false;
    p.vy = 100;
    const host = makeHost(p);
    new Drone(100, 106).update(1 / 120, host);
    expect(droneChain(p)).toBe(1);

    p.onGround = true;
    new Drone(400, 400).update(1 / 120, host);
    expect(droneChain(p)).toBe(0);
  });
});

describe('coal bomb contact', () => {
  function drive(bomb: CoalBomb, host: EntityHost, ticks = 24): void {
    for (let i = 0; i < ticks; i++) bomb.update(DT, host);
  }

  it('stomps once and stays harmless while the launched bomb rises through the player', () => {
    const p = createPlayerState(100, 92);
    p.vy = 120;
    const bomb = new CoalBomb(100, 100);
    const host = makeHost(p);
    const sfx: string[] = [];
    let hurts = 0;
    let stops = 0;
    host.playSfx = (name) => sfx.push(name);
    host.hurtPlayer = () => {
      hurts++;
    };
    host.hitStop = () => {
      stops++;
    };

    drive(bomb, host);

    expect(bomb.launched).toBe(true);
    expect(p.vy).toBe(CONSTANTS.stompBounce);
    expect(sfx).toEqual(['stomp']);
    expect(stops).toBe(1);
    expect(hurts).toBe(0);
  });

  it('knocks a dashed coal once and never hurts the dashing player on later ticks', () => {
    const p = createPlayerState(100, 100);
    p.dashing = true;
    const bomb = new CoalBomb(100, 100);
    const host = makeHost(p);
    const sfx: string[] = [];
    let hurts = 0;
    let stops = 0;
    host.playSfx = (name) => sfx.push(name);
    host.hurtPlayer = () => {
      hurts++;
    };
    host.hitStop = () => {
      stops++;
    };

    drive(bomb, host);

    expect(bomb.launched).toBe(true);
    expect(sfx).toEqual(['dash']);
    expect(stops).toBe(1);
    expect(hurts).toBe(0);
  });
});

describe('cracked wall', () => {
  it('shatters when a dash carries the player into it', () => {
    const p = createPlayerState(100, 100);
    p.dashing = true;
    const host = makeHost(p);
    let revealed = 0;
    host.revealHiddenAt = () => {
      revealed++;
    };
    const wall = new CrackedWall(104, 100, 16, 32);

    wall.update(1 / 120, host);

    expect(wall.dead).toBe(true);
    expect(revealed).toBe(1);
  });

  it('stays whole when the player is not inside it', () => {
    const wall = new CrackedWall(200, 100, 16, 32);

    wall.update(1 / 120, makeHost(createPlayerState(100, 100)));

    expect(wall.dead).toBe(false);
  });

  it('leaves the player solids only while a dash is active', () => {
    const wall = new CrackedWall(100, 100, 16, 32);
    const beetle = new Beetle(0, 0);

    expect(playerSolids([wall, beetle], false)).toHaveLength(1);
    expect(playerSolids([wall, beetle], true)).toHaveLength(0);
  });

  it('shatters when the dash starts while the player stands next to it', () => {
    const map = makeMap();
    const p = createPlayerState(100, 100);
    const wall = new CrackedWall(110, 100, 16, 32);
    const host = makeHost(p);
    let revealed = 0;
    host.revealHiddenAt = () => {
      revealed++;
    };

    let dashPressed = true;
    for (let i = 0; i < 6 && !wall.dead; i++) {
      const press = makeInput({ right: true, dash: true, dashPressed });
      dashPressed = false;
      const solids = playerSolids([wall], dashActive(p, press));
      stepPlayer(p, press, { map, solids }, DT);
      wall.update(DT, host);
    }

    expect(wall.dead).toBe(true);
    expect(revealed).toBe(1);
  });

  it('stays whole when the player walks into it without dashing', () => {
    const map = makeMap();
    const p = createPlayerState(100, 100);
    const wall = new CrackedWall(110, 100, 16, 32);
    const host = makeHost(p);

    for (let i = 0; i < 30; i++) {
      const press = makeInput({ right: true });
      const solids = playerSolids([wall], dashActive(p, press));
      stepPlayer(p, press, { map, solids }, DT);
      wall.update(DT, host);
    }

    expect(wall.dead).toBe(false);
    expect(p.x + p.w).toBeLessThanOrEqual(110);
  });
});

describe('entity spawn geometry', () => {
  it('anchors a tall updraft to the bottom of its tile', () => {
    const updraft = createEntity({ type: 'updraft', tx: 9, ty: 16, props: { height: 192 } }, 0);

    expect(updraft).toBeInstanceOf(Updraft);
    expect(updraft?.y).toBe(80);
    expect((updraft?.y ?? 0) + (updraft?.h ?? 0)).toBe((16 + 1) * 16);
  });

  it('keeps the default updraft height without props', () => {
    const updraft = createEntity({ type: 'updraft', tx: 0, ty: 4 }, 0);

    expect(updraft?.h).toBe(64);
    expect(updraft?.y).toBe((4 + 1) * 16 - 64);
  });
});

describe('cable car carry', () => {
  it('carries a player standing on its deck by the car motion', () => {
    const car = new CableCar(100, 200, 128);
    const p = createPlayerState(110, 200 - CONSTANTS.playerHeight);
    p.vy = 10;
    const host = makeHost(p);
    const startX = p.x;

    car.update(1 / 60, host);

    expect(car.x).not.toBe(100);
    expect(p.x - startX).toBeCloseTo(car.x - 100, 5);
    expect(p.y).toBe(200 - CONSTANTS.playerHeight);
  });

  it('leaves a player who is not standing on it alone', () => {
    const car = new CableCar(100, 200, 128);
    const p = createPlayerState(400, 100);
    p.vy = 10;
    const host = makeHost(p);

    car.update(1 / 60, host);

    expect(p.x).toBe(400);
    expect(p.y).toBe(100);
  });
});

describe('gear platform crank', () => {
  it('carries the rider up and along as it rotates', () => {
    const gear = new GearPlatform(100, 200, { orbit: 32, speed: 1 });
    const p = createPlayerState(110, 200 - CONSTANTS.playerHeight);
    p.vy = 10;
    const host = makeHost(p);
    const startY = p.y;

    gear.update(0.2, host);

    expect(p.y).toBeLessThan(startY);
    expect(p.x).toBeGreaterThan(110);
  });

  it('does not carry a player standing beside it', () => {
    const gear = new GearPlatform(100, 200, { orbit: 32, speed: 1 });
    const p = createPlayerState(300, 100);
    p.vy = 10;
    const host = makeHost(p);

    gear.update(0.2, host);

    expect(p.x).toBe(300);
    expect(p.y).toBe(100);
  });
});

describe('timed lantern chain', () => {
  it('bounces only while the lantern is lit', () => {
    const litPlayer = createPlayerState(100, 100);
    const lit = new Lantern(100, 100, { cycle: 2, phase: 0 });
    lit.update(0.1, makeHost(litPlayer));
    expect(litPlayer.vy).toBe(CONSTANTS.lanternBounce);

    const darkPlayer = createPlayerState(100, 100);
    const dark = new Lantern(100, 100, { cycle: 2, phase: 1.5 });
    dark.update(0.1, makeHost(darkPlayer));
    expect(dark.lit()).toBe(0);
    expect(darkPlayer.vy).toBe(0);
  });

  it('lights and darkens on its cycle', () => {
    const lantern = new Lantern(0, 0, { cycle: 2, phase: 0 });
    const player = createPlayerState(400, 400);
    const host = makeHost(player);
    expect(lantern.lit()).toBe(1);
    lantern.update(1.2, host);
    expect(lantern.lit()).toBe(0);
    lantern.update(1.0, host);
    expect(lantern.lit()).toBe(1);
  });
});
