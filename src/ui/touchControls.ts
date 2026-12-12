/** On-screen touch controls: d-pad, Jump, Dash and Pause. */

import type { Action } from '../engine/input';
import { COLORS, uiFont } from './theme';

export interface TouchButton {
  action: Action;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

/** Layout in UI (CSS) pixels for a canvas of `w` x `h`. */
export function touchLayout(w: number, h: number): TouchButton[] {
  const pad = 14;
  const size = 44;
  const bottom = h - pad - size;
  return [
    { action: 'left', x: pad, y: bottom, w: size, h: size, label: '‹' },
    { action: 'right', x: pad + size + 8, y: bottom, w: size, h: size, label: '›' },
    { action: 'dash', x: w - pad - size * 2 - 10, y: bottom, w: size, h: size, label: 'Dash' },
    { action: 'jump', x: w - pad - size, y: bottom - 8, w: size + 6, h: size + 6, label: 'Jump' },
    { action: 'pause', x: w - pad - 26, y: pad + 38, w: 26, h: 26, label: 'II' },
  ];
}

export function drawTouchControls(
  g: CanvasRenderingContext2D,
  layout: readonly TouchButton[],
  pressed: ReadonlySet<Action>,
): void {
  for (const button of layout) {
    const active = pressed.has(button.action);
    g.globalAlpha = active ? 0.85 : 0.5;
    g.beginPath();
    g.arc(button.x + button.w / 2, button.y + button.h / 2, Math.min(button.w, button.h) / 2, 0, Math.PI * 2);
    g.fillStyle = active ? COLORS.crimson : COLORS.parchment;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = COLORS.ink;
    g.stroke();
    g.globalAlpha = 1;
    g.font = uiFont(button.label.length > 2 ? 10 : 18, 'bold');
    g.fillStyle = active ? COLORS.parchment : COLORS.ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  }
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
}

/** Return the touch button under a point, if any. */
export function touchButtonAt(
  layout: readonly TouchButton[],
  px: number,
  py: number,
): TouchButton | undefined {
  return layout.find(
    (b) =>
      px >= b.x - 6 && px <= b.x + b.w + 6 && py >= b.y - 6 && py <= b.y + b.h + 6,
  );
}
