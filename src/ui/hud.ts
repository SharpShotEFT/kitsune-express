/**
 * In-game HUD: fox medallion, hearts, Golden Stamps, letters, dash pip,
 * the speedrun timer and the sound/pause icons. Drawn at UI resolution so
 * text stays crisp.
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

export interface BossHudState {
  hp: number;
  maxHp: number;
  portrait?: HTMLImageElement;
}

export interface HudIconRects {
  sound: { x: number; y: number; w: number; h: number };
  pause: { x: number; y: number; w: number; h: number };
}

export function hudIconRects(width: number): HudIconRects {
  return {
    sound: { x: width - 52, y: 6, w: 20, h: 20 },
    pause: { x: width - 28, y: 6, w: 20, h: 20 },
  };
}

export function drawHud(g: CanvasRenderingContext2D, state: HudState, width: number): void {
  const x = 8;
  const y = 6;
  medallion(g, state.portrait, x + 12, y + 12, 12);

  // Hearts
  for (let i = 0; i < state.maxHp; i++) {
    drawHeart(g, x + 30 + i * 11, y + 4, 8, i < state.hp);
  }

  // Stamps
  const stampY = y + 18;
  for (let i = 0; i < 3; i++) {
    const filled = state.stamps[i] === true;
    roundRect(g, x + 28 + i * 11, stampY, 9, 9, 1.5);
    g.fillStyle = filled ? COLORS.gold : 'rgba(43,29,46,0.25)';
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = COLORS.ink;
    g.stroke();
    if (filled) {
      g.fillStyle = COLORS.crimson;
      g.fillRect(x + 30.5 + i * 11, stampY + 2, 4, 5);
    }
  }

  // Letters
  const lx = x + 66;
  g.fillStyle = COLORS.parchment;
  g.strokeStyle = COLORS.ink;
  g.lineWidth = 1;
  g.fillRect(lx, stampY + 1, 10, 7);
  g.strokeRect(lx, stampY + 1, 10, 7);
  g.beginPath();
  g.moveTo(lx, stampY + 1);
  g.lineTo(lx + 5, stampY + 5);
  g.lineTo(lx + 10, stampY + 1);
  g.stroke();
  g.font = uiFont(10, 'bold');
  g.fillStyle = COLORS.ink;
  g.textBaseline = 'middle';
  g.fillText(String(state.letters), lx + 13, stampY + 5);

  // Dash pip
  const dashX = lx + 30;
  const dashY = stampY + 5;
  if (state.dashReady) {
    g.globalAlpha = 0.35;
    g.fillStyle = COLORS.crimson;
    g.beginPath();
    g.arc(dashX, dashY, 9, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  g.beginPath();
  g.arc(dashX, dashY, 4.5, 0, Math.PI * 2);
  g.fillStyle = state.dashReady ? COLORS.crimson : COLORS.stone;
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = COLORS.ink;
  g.stroke();

  // Timer
  g.font = uiFont(11, 'bold');
  g.textAlign = 'right';
  g.fillStyle = COLORS.parchment;
  g.strokeStyle = COLORS.ink;
  g.lineWidth = 3;
  const timeText = formatTime(state.timeMs);
  g.strokeText(timeText, width - 58, 18);
  g.fillText(timeText, width - 58, 18);

  // Icons
  const icons = hudIconRects(width);
  drawSoundIcon(g, icons.sound.x + 10, icons.sound.y + 10, !state.muted);
  drawPauseIcon(g, icons.pause.x + 10, icons.pause.y + 10);

  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
}

export function drawBossBar(
  g: CanvasRenderingContext2D,
  state: BossHudState,
  width: number,
): void {
  const barW = 150;
  const x = (width - barW) / 2;
  const y = 10;
  medallion(g, state.portrait, x - 14, y + 8, 11);
  g.font = uiFont(9, 'bold');
  g.fillStyle = COLORS.parchment;
  g.strokeStyle = COLORS.ink;
  g.lineWidth = 3;
  g.textAlign = 'center';
  g.strokeText('THE CLOCKWORK CONDUCTOR', width / 2, y - 1);
  g.fillText('THE CLOCKWORK CONDUCTOR', width / 2, y - 1);

  const segments = 3;
  const segW = (barW - (segments - 1) * 3) / segments;
  const perSegment = state.maxHp / segments;
  for (let i = 0; i < segments; i++) {
    const filled = Math.max(0, Math.min(perSegment, state.hp - i * perSegment));
    const ratio = filled / perSegment;
    const sx = x + i * (segW + 3);
    roundRect(g, sx, y + 3, segW, 8, 2);
    g.fillStyle = 'rgba(43,29,46,0.55)';
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = COLORS.brassDark;
    g.stroke();
    if (ratio > 0) {
      roundRect(g, sx + 1, y + 4, (segW - 2) * ratio, 6, 2);
      g.fillStyle = ratio > 0.5 ? COLORS.brass : COLORS.danger;
      g.fill();
    }
  }
  g.textAlign = 'left';
}

function medallion(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  cx: number,
  cy: number,
  r: number,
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
  g.lineWidth = 2;
  g.strokeStyle = COLORS.gold;
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = COLORS.ink;
  g.beginPath();
  g.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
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
  g.fillStyle = filled ? COLORS.crimson : 'rgba(43,29,46,0.25)';
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = COLORS.ink;
  g.stroke();
  if (filled) {
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath();
    g.arc(size * 0.35, size * 0.32, 1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawSoundIcon(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  on: boolean,
): void {
  g.save();
  g.translate(cx, cy);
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

function drawPauseIcon(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  g.fillStyle = COLORS.parchment;
  g.strokeStyle = COLORS.ink;
  g.lineWidth = 1;
  g.fillRect(cx - 4, cy - 5, 3, 10);
  g.strokeRect(cx - 4, cy - 5, 3, 10);
  g.fillRect(cx + 1, cy - 5, 3, 10);
  g.strokeRect(cx + 1, cy - 5, 3, 10);
}
