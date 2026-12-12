/** Boot: create the game, honour the debug URL params, expose __kitsune. */

import { Game } from './game';

declare global {
  interface Window {
    __kitsune?: { ready: boolean };
  }
}

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #game canvas');

const params = new URLSearchParams(window.location.search);
const sceneParam = params.get('scene') ?? undefined;
const seedParam = Number(params.get('seed') ?? '1');

window.__kitsune = { ready: false };

const game = new Game(canvas, {
  debugScene: sceneParam,
  seed: Number.isFinite(seedParam) ? seedParam : 1,
  forceTouch: params.get('touch') === '1',
});

void game.start().then(() => {
  if (window.__kitsune) window.__kitsune.ready = true;
});
