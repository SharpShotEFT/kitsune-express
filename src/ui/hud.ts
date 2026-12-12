/**
 * In-game HUD: fox medallion, hearts, Golden Stamps, letters, dash pip,
 * the speedrun timer and the sound/pause icons. Drawn at UI resolution so
 * text stays crisp, at the same scale as the world layer so it reads at the
 * sizes the design system specifies in logical pixels.
 */

import { COLORS, uiFont } from './theme';
import { formatTime } from '../engine/math';
import { roundRect } from './widgets';

export interface HudState {
  hp: number;
  maxHp: number;
  stamps: boolean[];
  letters: number;
  dashReady: boolean;
  timeMs: number;
  muted: boolean;
  portrait?: HTMLImageElement;
}

/** The letterboxed gameplay viewport in UI (CSS) pixels. */
export interface HudViewport {
  x: number;
  y: number;
  w: number;
  h: number;
  /** UI pixels per logical game pixel: the world layer's integer-ish scale. */
  scale: number;
}

export interface HudIconRects {
  sound: { x: number; y: number; w: number; h: number };
  pause: { x: number; y: number; w: number; h: number };
}

export function hudIconRects(view: HudViewport): HudIconRects {
  const s = view.scale;
  const right = view.x + view.w - 8 * s;
  return {
    sound: { x: right - 38 * s, y: view.y + 7 * s, w: 18 * s, h: 18 * s },
    pause: { x: right - 18 * s, y: view.y + 7 * s, w: 18 * s, h: 18 * s },
  };
}

/** Light-outlined label that stays readable on sky, clouds and letterbox. */
function outlined(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  s: number,
  fill: string = COLORS.parchment,
): void {
  g.lineWidth = 2.5 * s;
  g.strokeStyle = COLORS.ink;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

function hudPanel(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  s: number,
): void {
  roundRect(g, x, y, w, h, 5 * s);
  g.fillStyle = 'rgba(26,17,32,0.45)';
  g.fill();
  g.lineWidth = Math.max(1, s);
  g.strokeStyle = 'rgba(246,234,210,0.28)';
  g.stroke();
}

export function drawHud(g: CanvasRenderingContext2D, state: HudState, view: HudViewport): void {
  const s = view.scale;
  const x = view.x + 4 * s;
  const y = view.y + 4 * s;
  const leftW = 108 * s;
  hudPanel(g, x, y, leftW, 30 * s, s);
  hudPanel(g, view.x + view.w - 100 * s, y, 95 * s, 24 * s, s);

  medallion(g, state.portrait, x + 12 * s, y + 12 * s, 9 * s, s);

  // Hearts: lost ones keep a light outline so they read on the dark panel.
  for (let i = 0; i < state.maxHp; i++) {
    drawHeart(g, x + 26 * s + i * 9 * s, y + 4 * s, 8 * s, i < state.hp);
  }

  // Stamps with their "found/3" label.
  const stampY = y + 16 * s;
  const found = state.stamps.filter(Boolean).length;
  for (let i = 0; i < 3; i++) {
    const filled = state.stamps[i] === true;
    roundRect(g, x + 26 * s + i * 9 * s, stampY, 8 * s, 8 * s, 1.5 * s);
    g.fillStyle = filled ? COLORS.gold : 'rgba(246,234,210,0.16)';
    g.fill();
    g.lineWidth = Math.max(1, s);
    g.strokeStyle = filled ? COLORS.ink : 'rgba(246,234,210,0.85)';
    g.stroke();
    if (filled) {
      g.fillStyle = COLORS.crimson;
      g.fillRect(x + 28 * s + i * 9 * s, stampY + 2 * s, 3 * s, 4 * s);
    }
  }
  g.font = uiFont(9 * s, 'bold');
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  outlined(g, `${found}/3`, x + 55 * s, stampY + 8 * s, s);

  // Letters
  const lx = x + 74 * s;
  g.fillStyle = COLORS.parchment;
  g.strokeStyle = COLORS.ink;
  g.lineWidth = Math.max(1, s);
  g.fillRect(lx, stampY + s, 9 * s, 6 * s);
  g.strokeRect(lx, stampY + s, 9 * s, 6 * s);
  g.beginPath();
  g.moveTo(lx, stampY + s);
  g.lineTo(lx + 4.5 * s, stampY + 4.5 * s);
  g.lineTo(lx + 9 * s, stampY + s);
  g.stroke();
  outlined(g, String(state.letters), lx + 12 * s, stampY + 8 * s, s);

  // Dash pip
  const dashX = x + 98 * s;
  const dashY = stampY + 4 * s;
  if (state.dashReady) {
    g.globalAlpha = 0.35;
    g.fillStyle = COLORS.crimson;
    g.beginPath();
    g.arc(dashX, dashY, 8 * s, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  g.beginPath();
  g.arc(dashX, dashY, 4 * s, 0, Math.PI * 2);
  g.fillStyle = state.dashReady ? COLORS.crimson : COLORS.stone;
  g.fill();
  g.lineWidth = Math.max(1, s);
  g.strokeStyle = COLORS.ink;
  g.stroke();

  const icons = hudIconRects(view);

  // Timer
  g.font = uiFont(11 * s, 'bold');
  g.textAlign = 'right';
  outlined(g, formatTime(state.timeMs), icons.sound.x - 5 * s, view.y + 18 * s, s);
  g.textAlign = 'left';

  // Icons
  drawSoundIcon(g, icons.sound.x + 9 * s, icons.sound.y + 9 * s, !state.muted, s);
  drawPauseIcon(g, icons.pause.x + 9 * s, icons.pause.y + 9 * s, s);

  g.textBaseline = 'alphabetic';
}

function medallion(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  cx: number,
  cy: number,
  r: number,
  s: number,
): void {
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  if (img && img.width > 0) {
    const scale = Math.max((r * 2) / img.width, (r * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    g.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    g.fillStyle = COLORS.foxOrange;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
    g.fillStyle = COLORS.ink;
    g.beginPath();
    g.arc(cx - r * 0.3, cy - r * 0.1, r * 0.15, 0, Math.PI * 2);
    g.arc(cx + r * 0.3, cy - r * 0.1, r * 0.15, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.lineWidth = 2 * s;
  g.strokeStyle = COLORS.gold;
  g.stroke();
  g.lineWidth = Math.max(1, s);
  g.strokeStyle = COLORS.ink;
  g.beginPath();
  g.arc(cx, cy, r + 1.5 * s, 0, Math.PI * 2);
  g.stroke();
}

function drawHeart(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  filled: boolean,
): void {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.moveTo(size / 2, size * 0.9);
  g.bezierCurveTo(-size * 0.2, size * 0.45, size * 0.1, -size * 0.15, size / 2, size * 0.25);
  g.bezierCurveTo(size * 0.9, -size * 0.15, size * 1.2, size * 0.45, size / 2, size * 0.9);
  g.closePath();
  g.fillStyle = filled ? COLORS.crimson : 'rgba(43,29,46,0.4)';
  g.fill();
  g.lineWidth = Math.max(1, size / 8);
  g.strokeStyle = filled ? COLORS.ink : 'rgba(246,234,210,0.8)';
  g.stroke();
  if (filled) {
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath();
    g.arc(size * 0.35, size * 0.32, size / 8, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawSoundIcon(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  on: boolean,
  s: number,
): void {
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.fillStyle = COLORS.parchment;
  g.strokeStyle = COLORS.ink;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-5, -2);
  g.lineTo(-2, -2);
  g.lineTo(2, -5);
  g.lineTo(2, 5);
  g.lineTo(-2, 2);
  g.lineTo(-5, 2);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  if (on) {
    g.arc(3, 0, 4, -0.8, 0.8);
    g.stroke();
    g.beginPath();
    g.arc(3, 0, 7, -0.8, 0.8);
    g.stroke();
  } else {
    g.moveTo(4, -3);
    g.lineTo(9, 3);
    g.moveTo(9, -3);
    g.lineTo(4, 3);
    g.stroke();
  }
  g.restore();
}

function drawPauseIcon(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
): void {
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.fillStyle = COLORS.parchment;
  g.strokeStyle = COLORS.ink;
  g.lineWidth = 1;
  g.fillRect(-4, -5, 3, 10);
  g.strokeRect(-4, -5, 3, 10);
  g.fillRect(1, -5, 3, 10);
  g.strokeRect(1, -5, 3, 10);
  g.restore();
}
