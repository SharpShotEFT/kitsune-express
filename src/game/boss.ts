/**
 * Pure boss state machine for The Clockwork Conductor.
 *
 * Contract: intro -> phase1 (steam vents) -> phase2 (drone drops) ->
 * phase3 (coal bombs + everything) -> defeated. Nine hit points, three per
 * phase, a short invulnerability after each hit. Nothing here touches the DOM:
 * the arena entity feeds it time and the play scene turns its events into
 * hazards, so the whole fight can be tested without a canvas.
 */

export type BossPhase = 'intro' | 'phase1' | 'phase2' | 'phase3' | 'defeated';

export type BossAttack = 'steamVent' | 'drone' | 'coalBomb';

export type BossEventKind = BossAttack | 'phase' | 'defeated';

export interface BossEvent {
  kind: BossEventKind;
  /** Spawn slot across the arena, 0-based; 0 for phase and defeated events. */
  slot: number;
  phase: BossPhase;
}

export interface BossState {
  phase: BossPhase;
  hp: number;
  maxHp: number;
  /** Seconds of invulnerability left after a hit. */
  invuln: number;
  /** Seconds spent in the current phase. */
  phaseTimer: number;
  hitsThisPhase: number;
  /** Countdowns to the next attack of each kind, in seconds. */
  ventTimer: number;
  droneTimer: number;
  bombTimer: number;
  /** Which vent slot erupts next, so the steam sweeps across the arena. */
  sweepIndex: number;
}

export const BOSS_MAX_HP = 9;
export const BOSS_HP_PER_PHASE = 3;
/** Grace period after a furnace hit, so one bomb cannot count twice. */
export const BOSS_INVULN = 0.9;

export interface BossPhaseConfig {
  label: string;
  /** Seconds between steam-vent eruptions; 0 turns that attack off. */
  ventEvery: number;
  /** How many vent slots the sweep cycles through. */
  ventSlots: number;
  droneEvery: number;
  droneSlots: number;
  bombEvery: number;
  bombSlots: number;
}

/**
 * Each phase adds its named hazard and tightens the pace. Coal bombs run in
 * every phase because the furnace is the only way to damage the Conductor:
 * the phases are how hard it is to land one, not whether they exist.
 */
export const BOSS_PHASES: Record<'phase1' | 'phase2' | 'phase3', BossPhaseConfig> = {
  phase1: {
    label: 'Steam vents',
    ventEvery: 1.15,
    ventSlots: 5,
    droneEvery: 0,
    droneSlots: 0,
    bombEvery: 3.2,
    bombSlots: 2,
  },
  phase2: {
    label: 'Drone drops',
    ventEvery: 1.45,
    ventSlots: 5,
    droneEvery: 2.7,
    droneSlots: 3,
    bombEvery: 3.0,
    bombSlots: 2,
  },
  phase3: {
    label: 'Coal bombs',
    ventEvery: 1.25,
    ventSlots: 5,
    droneEvery: 2.9,
    droneSlots: 3,
    bombEvery: 2.2,
    bombSlots: 3,
  },
};

export function createBossState(): BossState {
  return {
    phase: 'intro',
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    invuln: 0,
    phaseTimer: 0,
    hitsThisPhase: 0,
    ventTimer: 0,
    droneTimer: 0,
    bombTimer: 0,
    sweepIndex: 0,
  };
}

export function bossPhaseConfig(phase: BossPhase): BossPhaseConfig | undefined {
  if (phase === 'phase1' || phase === 'phase2' || phase === 'phase3') return BOSS_PHASES[phase];
  return undefined;
}

/** Reset the per-phase timers. The first attack lands quickly so a phase opens with its signature. */
function beginPhase(state: BossState, phase: BossPhase): BossState {
  const config = bossPhaseConfig(phase);
  return {
    ...state,
    phase,
    phaseTimer: 0,
    hitsThisPhase: 0,
    sweepIndex: 0,
    ventTimer: config && config.ventEvery > 0 ? 0.5 : 0,
    droneTimer: config && config.droneEvery > 0 ? 1.2 : 0,
    bombTimer: config && config.bombEvery > 0 ? 1.8 : 0,
  };
}

/** Leave the intro when the banter card closes. */
export function startBossFight(state: BossState): BossState {
  if (state.phase !== 'intro') return state;
  return beginPhase(state, 'phase1');
}

/**
 * Advance time and collect the attacks that came due. Phase and defeat
 * events are raised here too, so one reader drives the whole encounter.
 */
export function stepBoss(state: BossState, dt: number): { state: BossState; events: BossEvent[] } {
  const events: BossEvent[] = [];
  const invuln = Math.max(0, state.invuln - dt);
  const phaseTimer = state.phaseTimer + dt;
  const config = bossPhaseConfig(state.phase);
  if (!config) return { state: { ...state, invuln, phaseTimer }, events };

  let { ventTimer, droneTimer, bombTimer, sweepIndex } = state;

  if (config.ventEvery > 0 && config.ventSlots > 0) {
    ventTimer -= dt;
    if (ventTimer <= 0) {
      ventTimer += config.ventEvery;
      events.push({ kind: 'steamVent', slot: sweepIndex % config.ventSlots, phase: state.phase });
      sweepIndex = (sweepIndex + 1) % config.ventSlots;
    }
  }

  if (config.droneEvery > 0 && config.droneSlots > 0) {
    droneTimer -= dt;
    if (droneTimer <= 0) {
      droneTimer += config.droneEvery;
      events.push({ kind: 'drone', slot: sweepIndex % config.droneSlots, phase: state.phase });
    }
  }

  if (config.bombEvery > 0 && config.bombSlots > 0) {
    bombTimer -= dt;
    if (bombTimer <= 0) {
      bombTimer += config.bombEvery;
      events.push({ kind: 'coalBomb', slot: sweepIndex % config.bombSlots, phase: state.phase });
    }
  }

  return {
    state: { ...state, invuln, phaseTimer, ventTimer, droneTimer, bombTimer, sweepIndex },
    events,
  };
}

/**
 * Apply a furnace hit. Damage is ignored during the intro, during the
 * invulnerability window and after defeat, and the unchanged state is
 * returned by reference so callers can tell a hit from a no-op.
 */
export function damageBoss(state: BossState, amount = 1): BossState {
  if (state.phase === 'defeated' || state.phase === 'intro' || state.invuln > 0 || amount <= 0) {
    return state;
  }
  const hp = Math.max(0, state.hp - amount);
  const nextPhase: BossPhase =
    hp <= 0 ? 'defeated' : hp <= BOSS_HP_PER_PHASE ? 'phase3' : hp <= BOSS_HP_PER_PHASE * 2 ? 'phase2' : 'phase1';

  if (nextPhase === state.phase) {
    return { ...state, hp, invuln: BOSS_INVULN, hitsThisPhase: state.hitsThisPhase + amount };
  }
  return { ...beginPhase({ ...state, hp }, nextPhase), invuln: BOSS_INVULN };
}

export function bossDefeated(state: BossState): boolean {
  return state.phase === 'defeated';
}

/** How many of a phase's three hit points are still lit, for the HUD. */
export function bossPhaseHp(state: BossState, phaseIndex: number): number {
  // Phase 0 spans hp 9..7, phase 1 spans 6..4 and phase 2 spans 3..1.
  const segmentFloor = BOSS_MAX_HP - BOSS_HP_PER_PHASE * (phaseIndex + 1);
  return Math.max(0, Math.min(BOSS_HP_PER_PHASE, state.hp - segmentFloor));
}

export function bossPhaseLabel(state: BossState): string {
  const config = bossPhaseConfig(state.phase);
  if (config) return config.label;
  return state.phase === 'intro' ? 'The Conductor takes the stage' : 'The Conductor winds down';
}
