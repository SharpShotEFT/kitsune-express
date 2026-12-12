/**
 * The game shell: canvas sizing, the fixed-timestep loop (1/120 s update,
 * requestAnimationFrame render), the scene stack and shared services.
 */

import { ASSET_NAMES, AssetStore } from './engine/assets';
import { AudioEngine } from './engine/audio';
import { Input } from './engine/input';
import { loadSave, writeSave, type SaveData } from './engine/save';
import { COLORS } from './ui/theme';

export const VIEW_W = 480;
export const VIEW_H = 270;
export const STEP = 1 / 120;

export interface Scene {
  readonly name: string;
  /** Draws over the scene below instead of replacing it. */
  readonly transparent?: boolean;
  enter?(game: Game): void;
  exit?(game: Game): void;
  update(dt: number, game: Game): void;
  renderWorld?(g: CanvasRenderingContext2D, game: Game): void;
  renderUI?(g: CanvasRenderingContext2D, game: Game): void;
}

export interface GameOptions {
  debugScene?: string;
  seed?: number;
  forceTouch?: boolean;
}

export class Game {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly input: Input;
  readonly audio: AudioEngine;
  readonly assets = new AssetStore();
  readonly debugScene?: string;
  readonly seed: number;
  save: SaveData;

  private stack: Scene[] = [];
  private lastTime = 0;
  private accumulator = 0;
  private rafId = 0;
  private running = false;

  cssWidth = 0;
  cssHeight = 0;
  dpr = 1;
  scale = 1;
  offsetX = 0;
  offsetY = 0;

  constructor(canvas: HTMLCanvasElement, opts: GameOptions = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.debugScene = opts.debugScene;
    this.seed = opts.seed ?? 1;
    this.input = new Input(canvas, { forceTouch: opts.forceTouch });
    this.save = loadSave();
    this.audio = new AudioEngine(this.save.muted);
    this.audio.setMuted(this.save.muted);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  get width(): number {
    return this.cssWidth;
  }

  get height(): number {
    return this.cssHeight;
  }

  persist(): void {
    writeSave(this.save);
  }

  push(scene: Scene): void {
    this.stack.push(scene);
    scene.enter?.(this);
  }

  pop(): void {
    const scene = this.stack.pop();
    scene?.exit?.(this);
  }

  replace(scene: Scene): void {
    while (this.stack.length > 0) this.pop();
    this.push(scene);
  }

  get current(): Scene | undefined {
    return this.stack[this.stack.length - 1];
  }

  async start(): Promise<void> {
    await this.assets.loadAll(ASSET_NAMES);
    this.ready = true;
    if (this.debugScene) {
      await this.enterDebugScene(this.debugScene);
    } else {
      const { TitleScene } = await import('./scenes/title');
      this.replace(new TitleScene());
    }
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  ready = false;

  private async enterDebugScene(name: string): Promise<void> {
    const { TitleScene } = await import('./scenes/title');
    const { WorldMapScene } = await import('./scenes/worldMap');
    const { PlayScene } = await import('./scenes/play');
    const stage = /^stage([1-4])$/.exec(name);
    if (name === 'title') {
      this.replace(new TitleScene());
    } else if (name === 'map') {
      this.replace(new WorldMapScene());
    } else if (stage) {
      this.replace(new PlayScene(Number(stage[1])));
    } else if (name === 'boss') {
      this.replace(new PlayScene(4));
    } else {
      this.replace(new TitleScene());
    }
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cssWidth = Math.max(1, rect.width);
    this.cssHeight = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(this.cssWidth * this.dpr);
    this.canvas.height = Math.round(this.cssHeight * this.dpr);
    const fit = Math.min(this.cssWidth / VIEW_W, this.cssHeight / VIEW_H);
    this.scale = fit >= 1 ? Math.max(1, Math.floor(fit * 2) / 2) : fit;
    this.offsetX = Math.round((this.cssWidth - VIEW_W * this.scale) / 2);
    this.offsetY = Math.round((this.cssHeight - VIEW_H * this.scale) / 2);
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    const frame = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.accumulator += frame;
    let steps = 0;
    while (this.accumulator >= STEP && steps < 10) {
      this.current?.update(STEP, this);
      // Edge-triggered input belongs to one fixed step: clearing it once per
      // rendered frame let justPressed() fire on every step of a 120 Hz frame.
      this.input.endFrame();
      this.accumulator -= STEP;
      steps++;
    }
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  render(): void {
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = COLORS.deepInk;
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // World layer: fixed 480x270 logical pixels, scaled to fit.
    g.save();
    g.translate(this.offsetX * this.dpr, this.offsetY * this.dpr);
    g.scale(this.scale * this.dpr, this.scale * this.dpr);
    g.beginPath();
    g.rect(0, 0, VIEW_W, VIEW_H);
    g.clip();
    for (const scene of this.stack) scene.renderWorld?.(g, this);
    g.restore();

    // UI layer: native CSS pixels for crisp text.
    g.save();
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const scene of this.stack) scene.renderUI?.(g, this);
    g.restore();
  }

  /** Fill the UI canvas with an image, cover fit, smoothed. */
  drawCover(g: CanvasRenderingContext2D, img: HTMLImageElement | undefined): void {
    if (!img) {
      g.fillStyle = COLORS.deepInk;
      g.fillRect(0, 0, this.cssWidth, this.cssHeight);
      return;
    }
    g.save();
    g.imageSmoothingEnabled = true;
    const scale = Math.max(this.cssWidth / img.width, this.cssHeight / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    g.drawImage(img, (this.cssWidth - w) / 2, (this.cssHeight - h) / 2, w, h);
    g.restore();
  }
}
