# Project notes

## Architecture

- `src/game.ts` owns the canvas, the fixed-timestep loop (1/120 s update,
  rAF render) and the scene stack. Scenes render in two layers: a 480x270
  world layer scaled to fit, and a native-resolution UI layer for crisp text.
- `src/game/physics.ts` is a pure player step. It knows nothing about the DOM;
  `src/engine/collision.ts` provides the tile/AABB helpers it uses.
- `src/game/rules.ts` holds the pure decisions (stomp vs hurt, bounces, dash
  refresh, damage). Entities call into it, so the rules stay testable.
- Entities live in `src/game/entities/` and receive an `EntityHost` from the
  play scene for particles, sound, shake, dash refresh and collectibles.
- Levels are ASCII tile maps plus entity spawn lists
  (`src/levels/types.ts`). Stage 1 is authored as 20x20 hand-drawn chunks that
  are concatenated; the builder throws if a chunk row is the wrong width.
- Saves are one JSON blob under `kitsune-express-save-v1`, validated field by
  field so a corrupted profile falls back to defaults instead of crashing.

## Conventions

- Tile characters: `#` roof shingles, `T` timber/chimney, `=` plank, `S` stone.
- Entity spawns are bottom-aligned inside their tile cell.
- Audio is muted by default and the setting persists in the save.
- Debug scene jump: `?scene=title|map|stage1|stage3|boss`.

## Known limits (foundation part)

- Stages 2-4 are placeholder maps; boss.ts is a state-machine skeleton and the
  victory scene is minimal. Later parts fill these in.
- Screenshots are captured by a later visual part.
