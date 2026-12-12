/**
 * Canvas UI widgets: parchment panels, buttons with hover/focus/pressed
 * states, padlocks and keycaps. Shared by every scene.
 */

import { COLORS, RADIUS, SPACE, uiFont } from './theme';

export interface ButtonOptions {
  primary?: boolean;
  disabled?: boolean;
}

export class Button {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  primary: boolean;
  disabled: boolean;
  focused = false;
  hovered = false;
  pressed = false;

  constructor(label: string, x: number, y: number, w: number, h: number, opts: ButtonOptions = {}) {
    this.label = label;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.primary = opts.primary ?? true;
    this.disabled = opts.disabled ?? false;
  }

  contains(px: number, py: number): boolean {
    return px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h;
  }

  draw(g: CanvasRenderingContext2D): void {
    const lift = this.hovered && !this.pressed && !this.disabled ? -1 : this.pressed ? 1 : 0;
    const x = this.x;
    const y = this.y + lift;

    g.save();
    g.shadowColor = COLORS.shadow;
    g.shadowBlur = this.pressed ? 1 : 3;
    g.shadowOffsetY = this.pressed ? 1 : 3;

    let fill: string;
    if (this.disabled) fill = COLORS.stone;
    else if (this.primary) {
      fill = this.pressed ? COLORS.crimsonDark : this.hovered ? '#d4564c' : COLORS.crimson;
    } else {
      fill = this.pressed ? COLORS.parchmentShade : this.hovered ? COLORS.white : COLORS.parchment;
    }

    roundRect(g, x, y, this.w, this.h, RADIUS.button);
    g.fillStyle = fill;
    g.fill();
    g.shadowColor = 'transparent';
    g.lineWidth = 2;
    g.strokeStyle = COLORS.ink;
    g.stroke();

    if (this.focused && !this.disabled) {
      roundRect(g, x - 3, y - 3, this.w + 6, this.h + 6, RADIUS.button + 2);
      g.lineWidth = 2;
      g.strokeStyle = COLORS.gold;
      g.stroke();
    }

    g.font = uiFont(12, 'bold');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = this.disabled
      ? 'rgba(43,29,46,0.55)'
      : this.primary
        ? COLORS.parchment
        : COLORS.ink;
    g.fillText(this.label, x + this.w / 2, y + this.h / 2 + 0.5);

    if (this.disabled) {
      drawLock(g, x + this.w - 16, y + this.h / 2 - 5, 10);
    }
    g.restore();
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
  }
}

export function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

export function drawPanel(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string = COLORS.parchment,
): void {
  g.save();
  g.shadowColor = COLORS.shadow;
  g.shadowBlur = 8;
  g.shadowOffsetY = 3;
  roundRect(g, x, y, w, h, RADIUS.panel);
  g.fillStyle = fill;
  g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 2;
  g.strokeStyle = COLORS.ink;
  g.stroke();
  g.restore();
}

export function drawLock(g: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  g.save();
  g.strokeStyle = COLORS.ink;
  g.fillStyle = COLORS.brassDark;
  g.lineWidth = Math.max(1, size * 0.14);
  g.beginPath();
  g.arc(x + size / 2, y + size * 0.38, size * 0.26, Math.PI, 0);
  g.stroke();
  g.fillRect(x + size * 0.18, y + size * 0.38, size * 0.64, size * 0.55);
  g.fillStyle = COLORS.gold;
  g.beginPath();
  g.arc(x + size / 2, y + size * 0.62, size * 0.08, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawKeycap(g: CanvasRenderingContext2D, label: string, x: number, y: number): number {
  g.font = uiFont(10, 'bold');
  const w = Math.max(16, g.measureText(label).width + 8);
  roundRect(g, x, y, w, 14, 3);
  g.fillStyle = COLORS.parchmentShade;
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = COLORS.ink;
  g.stroke();
  g.fillStyle = COLORS.ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, x + w / 2, y + 7.5);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  return w;
}

export function drawSpacingNote(): number {
  return SPACE.md;
}

/** Split text into lines that fit `maxWidth` in the current font. */
export function wrapText(
  g: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (g.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}
