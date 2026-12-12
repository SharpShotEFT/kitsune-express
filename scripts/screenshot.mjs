#!/usr/bin/env node
/**
 * Headless capture and smoke play-test for Kitsune Express.
 *
 * Serves the production build with `vite preview`, opens each debug scene
 * (?scene=...) in headless Chrome at 1280x720, holds keys for a moment to
 * exercise the game loop, and writes the five README screenshots. It fails
 * on any console error, uncaught exception, broken image or blank canvas.
 *
 *   node scripts/screenshot.mjs           use dist/ when present, else build
 *   node scripts/screenshot.mjs --build   rebuild first
 *
 * Chrome comes from $CHROME_PATH, a system Chrome/Chromium, or the browser
 * Playwright already downloaded.
 */

import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'screenshots');
const VIEWPORT = { width: 1280, height: 720 };

const EXPECTED_ASSETS = [
  'title-key-art.jpg',
  'world-map-bg.jpg',
  'sky-rooftops-bg.jpg',
  'windmill-aqueduct-bg.jpg',
  'storm-belltower-bg.jpg',
  'airship-boss-bg.jpg',
  'victory-card.jpg',
  'kitsune-portrait.jpg',
  'postmaster-portrait.jpg',
  'conductor-portrait.jpg',
];

// --- small helpers -------------------------------------------------------

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} exited with ${code}`));
    });
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return;
    } catch {
      // server not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function chromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  try {
    const bundled = chromium.executablePath();
    if (bundled && existsSync(bundled)) return bundled;
  } catch {
    // no browser downloaded
  }
  return undefined;
}

const isImageUrl = (url) => /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url);

// --- page helpers --------------------------------------------------------

const settle = (page, ms = 350) => page.waitForTimeout(ms);

const tap = async (page, key, ms = 90) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
};

/** Run right while jumping and dashing, like a player crossing the level. */
async function runRight(page, ms = 2400) {
  await page.keyboard.down('ArrowRight');
  const start = Date.now();
  let i = 0;
  while (Date.now() - start < ms) {
    const elapsed = Date.now() - start;
    if (i % 2 === 0) await tap(page, 'Space', 120);
    else await tap(page, 'ShiftLeft', 90);
    i++;
    await page.waitForTimeout(Math.max(0, Math.min(220, ms - (Date.now() - start))));
    if (elapsed > ms) break;
  }
  await page.keyboard.up('ArrowRight');
}

/** Sample the game canvas: a cheap fingerprint plus a colour count. */
function canvasProbe(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById('game');
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no #game canvas');
    // Read back through a scratch context so the game's own context stays
    // untouched (and Chrome does not warn about the readback).
    const scratch = document.createElement('canvas');
    scratch.width = canvas.width;
    scratch.height = canvas.height;
    const g = scratch.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, 0, 0);
    const { data } = g.getImageData(0, 0, scratch.width, scratch.height);
    const colors = new Set();
    let hash = 0;
    let samples = 0;
    for (let i = 0; i < data.length; i += 4 * 11) {
      const r = data[i];
      const gr = data[i + 1];
      const b = data[i + 2];
      colors.add(((r >> 4) << 8) | ((gr >> 4) << 4) | (b >> 4));
      hash = (Math.imul(hash, 31) + r + gr * 3 + b * 7) >>> 0;
      samples++;
    }
    return { hash, colors: colors.size, samples };
  });
}

async function framesAdvance(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const tick = () => {
          frames++;
          if (frames >= 3) resolve(true);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

// --- scene table ---------------------------------------------------------

const SCENES = [
  {
    id: 'title',
    file: '01-title.png',
    query: 'scene=title',
    warmup: async (page) => {
      await tap(page, 'ArrowDown');
      await tap(page, 'Enter');
      await settle(page, 250);
      await tap(page, 'Escape');
    },
  },
  {
    id: 'map',
    file: '02-world-map.png',
    query: 'scene=map',
    warmup: async (page) => {
      await tap(page, 'ArrowRight');
      await tap(page, 'ArrowRight');
      await tap(page, 'ArrowLeft');
    },
  },
  {
    id: 'stage1',
    file: '03-stage1-gameplay.png',
    query: 'scene=stage1',
    warmup: (page) => runRight(page, 1600),
    expectChange: true,
  },
  {
    id: 'stage3',
    file: '04-stage3-belltower.png',
    query: 'scene=stage3',
    warmup: (page) => runRight(page, 1600),
    expectChange: true,
  },
  {
    id: 'boss',
    file: '05-boss-fight.png',
    query: 'scene=boss',
    // Clear the four-line Conductor banter (two presses per line) so the
    // shot shows the arena and the boss bar, not the intro card.
    warmup: async (page) => {
      for (let i = 0; i < 10; i++) {
        await tap(page, 'Enter');
        await page.waitForTimeout(180);
      }
      await settle(page, 500);
      await runRight(page, 1200);
    },
    expectChange: true,
  },
];

// Extra stages exercised without a screenshot, so every stage's play loop runs.
const PLAYTEST_ONLY = [
  { id: 'stage2', query: 'scene=stage2', warmup: (page) => runRight(page, 2400), expectChange: true },
  { id: 'stage4', query: 'scene=stage4', warmup: SCENES.find((s) => s.id === 'boss').warmup, expectChange: true },
  // Touch overlay drawn on top of gameplay; keys still drive the same actions.
  { id: 'touch', query: 'scene=stage1&touch=1', warmup: (page) => runRight(page, 900), expectChange: true },
];

// --- one scene -----------------------------------------------------------

async function exercise(browser, baseUrl, scene, capture) {
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const errors = [];
  const warnings = [];
  const brokenImages = [];
  const imageStatus = new Map();

  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
    else if (message.type() === 'warning') warnings.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(`uncaught: ${error.message}`));
  page.on('requestfailed', (request) => {
    if (isImageUrl(request.url())) {
      brokenImages.push(`${request.url()} (${request.failure()?.errorText ?? 'request failed'})`);
    }
  });
  page.on('response', (response) => {
    if (!isImageUrl(response.url())) return;
    imageStatus.set(response.url(), response.status());
    if (response.status() >= 400) {
      brokenImages.push(`${response.url()} (HTTP ${response.status()})`);
    }
  });

  try {
    await page.goto(`${baseUrl}/?${scene.query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__kitsune?.ready === true, undefined, {
      timeout: 20000,
    });
    await settle(page);

    const started = await framesAdvance(page);
    if (!started) errors.push('animation frames stopped');

    const before = await canvasProbe(page);
    if (scene.warmup) await scene.warmup(page);
    await settle(page, 400);
    const after = await canvasProbe(page);

    if (capture) {
      mkdirSync(SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(SHOTS, scene.file) });
    }

    const problems = [...errors, ...brokenImages];
    if (after.colors < 8) problems.push(`canvas looks blank (${after.colors} colours)`);
    if (scene.expectChange && before.hash === after.hash) {
      problems.push('canvas did not change while keys were held');
    }

    console.log(
      `${problems.length === 0 ? 'ok  ' : 'FAIL'} ${scene.id.padEnd(8)}` +
        `${capture ? scene.file.padEnd(24) : 'play-test'.padEnd(24)}` +
        `colours ${String(after.colors).padStart(4)}  ` +
        `changed ${before.hash !== after.hash ? 'yes' : 'no '}` +
        `  errors ${errors.length}  broken images ${brokenImages.length}`,
    );
    for (const warning of warnings) console.log(`     warning: ${warning}`);
    for (const problem of problems) console.log(`     ${problem}`);

    return { problems, imageStatus, errors, brokenImages };
  } finally {
    await page.close();
  }
}

// --- main ----------------------------------------------------------------

async function main() {
  const forceBuild = process.argv.includes('--build');
  const distIndex = path.join(ROOT, 'dist', 'index.html');
  if (forceBuild || !existsSync(distIndex)) {
    console.log('Building the game first...');
    await run('npm', ['run', 'build'], { cwd: ROOT });
  }

  const distAssets = path.join(ROOT, 'dist', 'assets');
  const jpgs = existsSync(distAssets)
    ? readdirSync(distAssets).filter((file) => file.endsWith('.jpg'))
    : [];
  if (jpgs.length !== EXPECTED_ASSETS.length) {
    throw new Error(`dist/assets holds ${jpgs.length} jpgs, expected ${EXPECTED_ASSETS.length}`);
  }

  const executablePath = chromeExecutable();
  if (!executablePath) {
    throw new Error('No Chrome/Chromium found. Set CHROME_PATH or install a browser.');
  }

  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!existsSync(viteBin)) throw new Error('vite is not installed (run npm install)');
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let serverLog = '';
  server.stdout.on('data', (chunk) => {
    serverLog += chunk;
  });
  server.stderr.on('data', (chunk) => {
    serverLog += chunk;
  });
  const stopServer = () => {
    if (!server.killed) server.kill('SIGTERM');
  };
  process.once('exit', stopServer);
  process.once('SIGINT', () => {
    stopServer();
    process.exit(130);
  });

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio'],
  });

  const failures = [];
  const allImageStatus = new Map();
  try {
    await waitForServer(baseUrl);
    console.log(`Serving dist/ at ${baseUrl} with ${executablePath}`);

    for (const scene of SCENES) {
      const result = await exercise(browser, baseUrl, scene, true);
      for (const [url, status] of result.imageStatus) allImageStatus.set(url, status);
      if (result.problems.length > 0) failures.push(`${scene.id}: ${result.problems.join('; ')}`);
    }
    console.log('Extra stages without screenshots:');
    for (const scene of PLAYTEST_ONLY) {
      const result = await exercise(browser, baseUrl, scene, false);
      for (const [url, status] of result.imageStatus) allImageStatus.set(url, status);
      if (result.problems.length > 0) failures.push(`${scene.id}: ${result.problems.join('; ')}`);
    }
  } finally {
    await browser.close();
    stopServer();
    await new Promise((resolve) => {
      if (server.exitCode !== null) resolve();
      else server.once('exit', resolve);
    });
  }

  // Every pre-generated illustration must have loaded from the served build.
  const missingAssets = EXPECTED_ASSETS.filter((name) => {
    const entry = [...allImageStatus.entries()].find(([url]) => url.endsWith(`assets/${name}`));
    return !entry || entry[1] !== 200;
  });
  if (missingAssets.length > 0) {
    failures.push(`assets not served with HTTP 200: ${missingAssets.join(', ')}`);
  }

  if (failures.length > 0) {
    console.error('\nScreenshot run failed:');
    for (const failure of failures) console.error(`- ${failure}`);
    if (serverLog.trim()) console.error(serverLog.trim());
    process.exitCode = 1;
    return;
  }
  console.log(`\nAll scenes clean. ${SCENES.length} screenshots written to screenshots/.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
