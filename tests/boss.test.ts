import { describe, expect, it } from 'vitest';
import {
  BOSS_INVULN,
  BOSS_MAX_HP,
  BOSS_PHASES,
  bossDefeated,
  bossPhaseConfig,
  bossPhaseHp,
  bossPhaseLabel,
  createBossState,
  damageBoss,
  startBossFight,
  stepBoss,
  type BossState,
} from '../src/game/boss';

/** Let the post-hit grace period run out, then land one hit. */
function hit(state: BossState): BossState {
  const rested = stepBoss(state, BOSS_INVULN + 0.01).state;
  return damageBoss(rested, 1);
}

function start(): BossState {
  return startBossFight(createBossState());
}

describe('boss state machine', () => {
  it('starts in the intro at full health', () => {
    const state = createBossState();
    expect(state.phase).toBe('intro');
    expect(state.hp).toBe(BOSS_MAX_HP);
    expect(state.maxHp).toBe(BOSS_MAX_HP);
    expect(state.invuln).toBe(0);
  });

  it('starts the fight from the intro, once', () => {
    const started = startBossFight(createBossState());
    expect(started.phase).toBe('phase1');
    expect(started.hp).toBe(BOSS_MAX_HP);
    expect(startBossFight(started)).toBe(started);
  });

  it('ignores damage before the fight starts', () => {
    const state = createBossState();
    expect(damageBoss(state, 1)).toBe(state);
    expect(state.hp).toBe(BOSS_MAX_HP);
  });

  it('takes a hit point and grants invulnerability', () => {
    const state = damageBoss(start(), 1);
    expect(state.hp).toBe(BOSS_MAX_HP - 1);
    expect(state.invuln).toBe(BOSS_INVULN);
    expect(state.phase).toBe('phase1');
  });

  it('ignores a second hit while invulnerable', () => {
    const once = damageBoss(start(), 1);
    expect(damageBoss(once, 1)).toBe(once);
    expect(once.hp).toBe(BOSS_MAX_HP - 1);
  });

  it('accepts the next hit once invulnerability fades', () => {
    const once = damageBoss(start(), 1);
    const rested = stepBoss(once, BOSS_INVULN + 0.01).state;
    expect(rested.invuln).toBe(0);
    expect(damageBoss(rested, 1).hp).toBe(BOSS_MAX_HP - 2);
  });

  it('moves to phase 2 after three hits', () => {
    const state = hit(hit(hit(start())));
    expect(state.phase).toBe('phase2');
    expect(state.hp).toBe(6);
    expect(state.phaseTimer).toBe(0);
  });

  it('moves to phase 3 after six hits', () => {
    const state = hit(hit(hit(hit(hit(hit(start()))))));
    expect(state.phase).toBe('phase3');
    expect(state.hp).toBe(3);
  });

  it('is defeated after nine hits', () => {
    let state = start();
    for (let i = 0; i < BOSS_MAX_HP; i++) state = hit(state);
    expect(state.phase).toBe('defeated');
    expect(state.hp).toBe(0);
    expect(bossDefeated(state)).toBe(true);
  });

  it('ignores damage after defeat', () => {
    let state = start();
    for (let i = 0; i < BOSS_MAX_HP; i++) state = hit(state);
    expect(damageBoss(state, 1)).toBe(state);
  });

  it('counts the lit hit points of each phase segment', () => {
    const at = (hp: number): BossState => ({ ...start(), hp });
    expect([0, 1, 2].map((i) => bossPhaseHp(at(9), i))).toEqual([3, 3, 3]);
    expect([0, 1, 2].map((i) => bossPhaseHp(at(8), i))).toEqual([2, 3, 3]);
    expect([0, 1, 2].map((i) => bossPhaseHp(at(5), i))).toEqual([0, 2, 3]);
    expect([0, 1, 2].map((i) => bossPhaseHp(at(0), i))).toEqual([0, 0, 0]);
  });

  it('labels each phase', () => {
    expect(bossPhaseLabel(createBossState())).toContain('Conductor');
    expect(bossPhaseLabel(start())).toBe('Steam vents');
    expect(bossPhaseLabel({ ...start(), phase: 'phase2' })).toBe('Drone drops');
    expect(bossPhaseLabel({ ...start(), phase: 'phase3' })).toBe('Coal bombs');
    expect(bossPhaseLabel({ ...start(), phase: 'defeated' })).toContain('winds down');
  });
});

describe('boss attack schedule', () => {
  it('has no attacks in the intro or after defeat', () => {
    expect(stepBoss(createBossState(), 5).events).toEqual([]);
    const defeated = { ...start(), phase: 'defeated' as const };
    expect(stepBoss(defeated, 5).events).toEqual([]);
  });

  it('opens phase 1 with a steam sweep and no drones', () => {
    const { events } = stepBoss(start(), 1);
    expect(events.filter((e) => e.kind === 'steamVent')).toHaveLength(1);
    expect(events.find((e) => e.kind === 'steamVent')?.slot).toBe(0);
    expect(events.filter((e) => e.kind === 'drone')).toHaveLength(0);
  });

  it('sweeps the vents across their slots in order', () => {
    let state = start();
    const slots: number[] = [];
    for (let i = 0; i < 70; i++) {
      const step = stepBoss(state, 0.1);
      state = step.state;
      for (const event of step.events) if (event.kind === 'steamVent') slots.push(event.slot);
    }
    expect(slots.slice(0, 6)).toEqual([0, 1, 2, 3, 4, 0]);
  });

  it('adds drone drops in phase 2', () => {
    const phase2 = { ...start(), phase: 'phase2' as const, droneTimer: 1.2 };
    const { events } = stepBoss(phase2, 1.3);
    expect(events.some((e) => e.kind === 'drone')).toBe(true);
  });

  it('keeps coal bombs coming in every phase and quickens them', () => {
    expect(BOSS_PHASES.phase1.bombEvery).toBeGreaterThan(0);
    expect(BOSS_PHASES.phase2.bombEvery).toBeGreaterThan(0);
    expect(BOSS_PHASES.phase3.bombEvery).toBeGreaterThan(0);
    expect(BOSS_PHASES.phase3.bombEvery).toBeLessThan(BOSS_PHASES.phase1.bombEvery);
  });

  it('drops coal bombs on their own timer', () => {
    const { events } = stepBoss({ ...start(), bombTimer: 0.2 }, 0.25);
    expect(events.some((e) => e.kind === 'coalBomb')).toBe(true);
  });

  it('knows only the three fight phases', () => {
    expect(bossPhaseConfig('phase1')).toBe(BOSS_PHASES.phase1);
    expect(bossPhaseConfig('intro')).toBeUndefined();
    expect(bossPhaseConfig('defeated')).toBeUndefined();
  });
});
