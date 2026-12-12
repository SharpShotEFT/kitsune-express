import { describe, expect, it } from 'vitest';
import { LEVELS, STAGE_COUNT, getLevel } from '../src/levels';
import { STAGE_1 } from '../src/levels/stage1';
import { STAGE_2 } from '../src/levels/stage2';
import { STAGE_3 } from '../src/levels/stage3';
import { STAGE_4 } from '../src/levels/stage4';

describe('stage registry', () => {
  it('registers four stages in order', () => {
    expect(STAGE_COUNT).toBe(4);
    expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4]);
    expect(getLevel(3)?.name).toBe('Storm Belltower');
  });

  it('every stage map is a well-formed rectangle', () => {
    for (const level of LEVELS) {
      expect(level.rows).toHaveLength(level.height);
      for (const row of level.rows) expect(row).toHaveLength(level.width);
    }
  });

  it('every entity spawn sits inside its stage', () => {
    for (const level of LEVELS) {
      for (const spawn of level.entities) {
        expect(spawn.tx).toBeGreaterThanOrEqual(0);
        expect(spawn.tx).toBeLessThan(level.width);
        expect(spawn.ty).toBeGreaterThanOrEqual(0);
        expect(spawn.ty).toBeLessThan(level.height);
      }
      expect(level.playerStart.tx).toBeGreaterThanOrEqual(0);
      expect(level.playerStart.ty).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('stage 1 - Timber Roofs', () => {
  it('is a long, hand-built route with checkpoints and a goal', () => {
    expect(STAGE_1.width).toBe(240);
    expect(STAGE_1.height).toBe(20);
    expect(STAGE_1.checkpoints).toHaveLength(2);
    expect(STAGE_1.entities.filter((e) => e.type === 'goalPost')).toHaveLength(1);
  });

  it('has three hidden stamps behind three cracked walls', () => {
    expect(STAGE_1.entities.filter((e) => e.type === 'stamp')).toHaveLength(3);
    expect(STAGE_1.entities.filter((e) => e.type === 'crackedWall')).toHaveLength(3);
  });

  it('has beetles, lanterns, crumble tiles and letters', () => {
    const count = (type: string): number => STAGE_1.entities.filter((e) => e.type === type).length;
    expect(count('beetle')).toBeGreaterThanOrEqual(3);
    expect(count('lantern')).toBeGreaterThanOrEqual(3);
    expect(count('crumbleTile')).toBeGreaterThanOrEqual(6);
    expect(count('letter')).toBeGreaterThanOrEqual(5);
  });

  it('starts the player on solid ground', () => {
    const { tx, ty } = STAGE_1.playerStart;
    expect(STAGE_1.rows[ty + 1][tx]).toBe('#');
  });
});

describe('stage 2 - Windmill Aqueduct', () => {
  const count = (type: string): number => STAGE_2.entities.filter((e) => e.type === type).length;

  it('is a long aqueduct span with checkpoints and a goal', () => {
    expect(STAGE_2.width).toBe(240);
    expect(STAGE_2.height).toBe(20);
    expect(STAGE_2.checkpoints).toHaveLength(2);
    expect(count('goalPost')).toBe(1);
    expect(STAGE_2.backdrop).toBe('windmill-aqueduct-bg.jpg');
  });

  it('has three stamps, at least one behind a cracked wall', () => {
    expect(count('stamp')).toBe(3);
    expect(count('crackedWall')).toBeGreaterThanOrEqual(1);
    const hidden = STAGE_2.entities.filter((e) => e.type === 'stamp' && e.props?.hidden === true);
    expect(hidden.length).toBeGreaterThanOrEqual(1);
  });

  it('uses cable cars, updrafts, drones, lanterns and letters', () => {
    expect(count('cableCar')).toBeGreaterThanOrEqual(2);
    expect(count('updraft')).toBeGreaterThanOrEqual(2);
    expect(count('drone')).toBeGreaterThanOrEqual(3);
    expect(count('lantern')).toBeGreaterThanOrEqual(2);
    expect(count('letter')).toBeGreaterThanOrEqual(5);
  });

  it('starts the player on solid ground', () => {
    const { tx, ty } = STAGE_2.playerStart;
    expect('S#=T'.includes(STAGE_2.rows[ty + 1][tx])).toBe(true);
  });
});

describe('stage 3 - Storm Belltower', () => {
  const count = (type: string): number => STAGE_3.entities.filter((e) => e.type === type).length;

  it('is a tall climb with checkpoints and a goal', () => {
    expect(STAGE_3.width).toBe(200);
    expect(STAGE_3.height).toBe(28);
    expect(STAGE_3.checkpoints).toHaveLength(2);
    expect(count('goalPost')).toBe(1);
    expect(STAGE_3.backdrop).toBe('storm-belltower-bg.jpg');
  });

  it('has three stamps, at least one behind a cracked wall', () => {
    expect(count('stamp')).toBe(3);
    expect(count('crackedWall')).toBeGreaterThanOrEqual(1);
    const hidden = STAGE_3.entities.filter((e) => e.type === 'stamp' && e.props?.hidden === true);
    expect(hidden.length).toBeGreaterThanOrEqual(1);
  });

  it('climbs on gears and crumbling ledges with a timed lantern chain', () => {
    expect(count('gearPlatform')).toBeGreaterThanOrEqual(3);
    expect(count('crumbleTile')).toBeGreaterThanOrEqual(6);
    expect(count('letter')).toBeGreaterThanOrEqual(5);
    const timed = STAGE_3.entities.filter(
      (e) => e.type === 'lantern' && typeof e.props?.cycle === 'number',
    );
    expect(timed.length).toBeGreaterThanOrEqual(3);
  });

  it('starts the player on solid ground', () => {
    const { tx, ty } = STAGE_3.playerStart;
    expect('S#=T'.includes(STAGE_3.rows[ty + 1][tx])).toBe(true);
  });
});

describe('stage 4 - Clockwork Airship', () => {
  const count = (type: string): number => STAGE_4.entities.filter((e) => e.type === type).length;

  it('is a boss arena with three stamps to match the 12 total', () => {
    expect(STAGE_4.boss).toBe(true);
    expect(count('conductor')).toBe(1);
    expect(count('stamp')).toBe(3);
    expect(count('steamVent')).toBeGreaterThanOrEqual(3);
  });
});
