/**
 * Pure boss state machine for The Clockwork Conductor.
 *
 * Contract: intro -> phase1 (steam vents) -> phase2 (drone drops) ->
 * phase3 (coal bombs) -> defeated. Nine hit points, three per phase, a short
 * invulnerability after each hit. The arena and phase content are built by
 * later parts; this module only owns the state and the transitions.
 */

export type BossPhase = 'intro' | 'phase1' | 'phase2' | 'phase3' | 'defeated';

export interface BossState {
  phase: BossPhase;
  hp: number;
  maxHp: number;
  /** Seconds of invulnerability left after a hit. */
  invuln: number;
  /** Seconds spent in the current phase. */
  phaseTimer: number;
  hitsThisPhase: number;
}

export const BOSS_MAX_HP = 9;
export const BOSS_INVULN = 0.9;

export function createBossState(): BossState {
  return {
    phase: 'intro',
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    invuln: 0,
    phaseTimer: 0,
    hitsThisPhase: 0,
  };
}

/** Leave the intro when the dialogue card closes. */
export function startBossFight(state: BossState): BossState {
  if (state.phase === 'intro') return { ...state, phase: 'phase1', phaseTimer: 0 };
  return state;
}

export function stepBoss(state: BossState, dt: number): BossState {
  if (state.phase === 'defeated') return state;
  return {
    ...state,
    invuln: Math.max(0, state.invuln - dt),
    phaseTimer: state.phaseTimer + dt,
  };
}

/**
 * Apply a furnace hit. Returns the new state; damage is ignored during the
 * invulnerability window or after defeat.
 */
export function damageBoss(state: BossState, amount = 1): BossState {
  if (state.phase === 'defeated' || state.invuln > 0 || state.phase === 'intro') return state;
  const hp = Math.max(0, state.hp - amount);
  const hitsThisPhase = state.hitsThisPhase + amount;
  let phase: BossPhase = state.phase;
  if (hp <= 0) phase = 'defeated';
  else if (hp <= 3) phase = 'phase3';
  else if (hp <= 6) phase = 'phase2';
  const phaseChanged = phase !== state.phase;
  return {
    ...state,
    hp,
    phase,
    invuln: BOSS_INVULN,
    hitsThisPhase: phaseChanged ? 0 : hitsThisPhase,
    phaseTimer: phaseChanged ? 0 : state.phaseTimer,
  };
}

export function bossDefeated(state: BossState): boolean {
  return state.phase === 'defeated';
}

export function bossPhaseLabel(state: BossState): string {
  switch (state.phase) {
    case 'intro':
      return 'The Conductor takes the stage';
    case 'phase1':
      return 'Steam vents';
    case 'phase2':
      return 'Drone drops';
    case 'phase3':
      return 'Coal bombs';
    case 'defeated':
      return 'The Conductor winds down';
  }
}
