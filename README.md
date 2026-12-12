# Kitsune Express

A 2D side-scrolling platformer set in a warm, clockwork sky-town. Pip the Fox
Courier runs the sky-post routes, bouncing off paper lanterns, wall-jumping
chimneys and stamping parcels, all the way to the Clockwork Conductor's
airship.

Built with TypeScript, Vite, HTML5 Canvas 2D and procedural Web Audio. No game
framework and no audio files: every sound is synthesized at runtime.

## Run

```bash
npm install
npm run dev        # local dev server
npm test           # vitest: physics, collision, rules, save
npm run build      # typecheck + production build into dist/
npm run preview    # serve the built game
```

## Controls

| Action | Keyboard |
| --- | --- |
| Move | Arrows / WASD |
| Jump (variable height) | Space / Z / W / Up |
| Scarf Dash (8 directions) | Shift / X / J / K |
| Pause | P / Esc |
| Confirm in menus | Enter / Space |

Touch devices get an on-screen d-pad, Jump, Dash and Pause. Force it with
`?touch=1`.

## Stages

1. Timber Roofs - sunlit rooftops, chimney wall-jumps, lantern bounces.
2. Windmill Aqueduct - placeholder route, filled in by later work.
3. Storm Belltower - placeholder route, filled in by later work.
4. Clockwork Airship - boss arena placeholder.

Clearing a stage unlocks the next. The pause menu has an "Unlock All Stages"
toggle for testing, and stamps/best times/letters persist in localStorage.

## Debug hooks

`?scene=title|map|stage1|stage3|boss` jumps straight into a scene, and
`window.__kitsune.ready` turns true once assets are loaded and the first scene
is running.

## Assets

Ten pre-generated illustrations live in `public/assets/` and are loaded through
`import.meta.env.BASE_URL`, so the build works both at the site root and under a
sub-path. `vite.config.ts` uses `base: './'`.

## Layout

```
src/engine/   input, audio, assets, camera, particles, collision, save, math
src/game/     physics, rules, player rendering, boss state, entities/
src/levels/   level types, stage maps, registry
src/scenes/   title, worldMap, stageIntro, play, pause, stageClear, victory
src/ui/       theme tokens, widgets, HUD, touch controls
tests/        vitest suites
```
