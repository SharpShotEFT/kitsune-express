# Project notes

## Architecture

- `src/game.ts` owns the canvas, the fixed-timestep loop (1/120 s update,
  rAF render) and the scene stack. Scenes render in two layers: a 480x270
  world layer scaled to fit, and a native-resolution UI layer for crisp text.
- `src/game/physics.ts` is a pure player step. It knows nothing about the DOM;
  `src/engine/collision.ts` provides the tile/AABB helpers it uses.
- `src/game/rules.ts` holds the pure decisions (stomp vs hurt, bounces, dash
  refresh, damage). Entities call into it, so the rules stay testable.
- `src/game/boss.ts` is the Conductor's pure state machine
  (intro -> phase1 steam vents -> phase2 drone drops -> phase3 coal bombs,
  9 HP, 3 per phase). The play scene owns the arena and feeds it events.
- Entities live in `src/game/entities/` and receive an `EntityHost` from the
  play scene for particles, sound, shake, dash refresh and collectibles.
- Levels are ASCII tile maps plus entity spawn lists
  (`src/levels/types.ts`). Stage 1 and 2 concatenate 20-wide hand-drawn chunks;
  stage 3 stamps tile rectangles into a tall tower; stage 4 is a single-screen
  boss arena. The builders throw if a chunk row is the wrong width.
- Saves are one JSON blob under `kitsune-express-save-v1`, validated field by
  field so a corrupted profile falls back to defaults instead of crashing.

## Build and test

- `npm run build` runs `tsc --noEmit` and then `vite build`; `base: './'` keeps
  the output working at the root and under a sub-path.
- `npm test` runs vitest over `tests/`: coyote time, jump buffer, variable
  jump, wall-jump, dash refresh, AABB/tile collision, stomp vs hurt, lantern
  bounce, boss phases/damage/invulnerability/defeat, entity behavior, level
  shape and save round-trip plus corrupted-save fallback.
- `npm run screenshots` builds when needed, serves `dist/`, drives the debug
  scenes in headless Chrome and writes the five PNGs. It fails on console
  errors, uncaught exceptions, broken images, a blank canvas or a stage that
  ignores held keys. This is the fastest end-to-end check of a rendering or
  scene change.

## Conventions

- Tile characters: `#` roof shingles, `T` timber/chimney, `=` plank, `S` stone,
  `B` brass, `A` aqueduct arch, `W` windmill, `C` clock face, `G` gear.
- Entity spawns are bottom-aligned inside their tile cell.
- Audio is muted by default and the setting persists in the save. Sound starts
  after the first user gesture, as browsers require.
- Debug scene jump: `?scene=title|map|stage1|stage2|stage3|stage4|boss`, with
  optional `&seed=1` and `&touch=1`.
- UI tokens and fonts come from `src/ui/theme.ts`; panels and buttons from
  `src/ui/widgets.ts`.

## Known issues

- `?seed=1` is plumbed through `Game` but no stage uses randomness yet, so it
  does not change what you see.
- The profile's `letters` field keeps the best single-stage letter count
  (`Math.max` on clear) rather than a running total across stages; the HUD
  counts the current run.
- "Unlock All Stages" is a persisted testing toggle, not a per-run one.
- Stage 4 is a single arena screen; the fight is the whole stage.
