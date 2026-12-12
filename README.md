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
npm run dev          # local dev server
npm run build        # typecheck + production build into dist/
npm run preview      # serve the built game
npm test             # vitest: physics, collision, rules, entities, boss, levels, save
npm run screenshots  # headless capture + smoke play-test (see below)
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

1. Timber Roofs - sunlit rooftops, chimney wall-jumps, lantern bounces,
   crumbling shingles and brass beetles.
2. Windmill Aqueduct - stone arches, steam cable cars, wind updrafts and
   hovering mail-drones.
3. Storm Belltower - a twilight vertical climb with rotating gear platforms,
   crumbling ledges and timed lantern chains.
4. Clockwork Airship - the arena fight against The Clockwork Conductor, whose
   three phases escalate from steam vents to drone drops to stompable coal
   bombs. Beat him to reach the Victory card.

Each stage hides three Golden Stamps behind cracked walls and scatters glowing
mail letters. Clearing a stage unlocks the next. The pause menu has an "Unlock
All Stages" toggle for testing, and stamps, best times, letters and the sound
setting persist in `localStorage` under `kitsune-express-save-v1`.

## Debug hooks

`?scene=title|map|stage1|stage2|stage3|stage4|boss` jumps straight into a
scene (`boss` is stage 4), `?seed=1` is accepted for deterministic runs (the
hand-authored stages do not vary with it yet), and `?touch=1` forces the touch
controls. `window.__kitsune.ready` turns true once assets are loaded
and the first scene is running.

## Screenshots

`npm run screenshots` runs `scripts/screenshot.mjs`:

- serves `dist/` with `vite preview` (it builds first when `dist/` is missing;
  pass `-- --build` to force a rebuild),
- opens each debug scene in headless Chrome at 1280x720,
- holds movement, jump and dash keys for a moment to exercise the game loop,
- writes `screenshots/01-title.png`, `02-world-map.png`,
  `03-stage1-gameplay.png`, `04-stage3-belltower.png` and
  `05-boss-fight.png`,
- fails on any console error, uncaught exception, broken image, blank canvas
  or a stage that does not react to input.

It also play-tests stage 2, stage 4 and the touch overlay without capturing
them. Chrome is found through `$CHROME_PATH`, a system Chrome/Chromium, or the
browser Playwright already downloaded.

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
src/ui/       theme tokens, widgets, HUD, boss HUD, touch controls
tests/        vitest suites
scripts/      screenshot.mjs (headless capture + play-test)
screenshots/  committed captures of the five key views
```
