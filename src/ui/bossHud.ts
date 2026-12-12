/**
 * Boss HUD for the Conductor fight: the segmented brass health bar with its
 * portrait medallion, the intro banter card and the phase banner. Drawn on the
 * native-resolution UI layer so the text stays crisp.
 */

import type { BossState } from '../game/boss';
import { bossPhaseHp, bossPhaseLabel, BOSS_HP_PER_PHASE } from '../game/boss';
import type { DialogLine } from '../levels/types';
import type { HudViewport } from './hud';
import { COLORS, displayFont, uiFont } from './theme';
import { drawPanel, roundRect, wrapText } from './widgets';

export function drawBossBar(
  g: CanvasRenderingContext2D,
  state: BossState,
  portrait: HTMLImageElement | undefined,
  view: HudViewport,
): void {
  const barW = Math.min(400, Math.round(view.w * 0.42));
  const x = Math.round(view.x + (view.w - barW) / 2);
  const y = Math.round(view.y + 26);
  const centerX = view.x + view.w / 2;
  const phaseIndex = state.phase === 'phase2' ? 1 : state.phase === 'phase3' ? 2 : 0;

  // Name plate.
  g.font = uiFont(12, 'bold');
  g.textAlign = 'center';
  g.lineWidth = 3;
  g.strokeStyle = COLORS.ink;
  g.strokeText('THE CLOCKWORK CONDUCTOR', centerX, y - 8);
  g.fillStyle = COLORS.parchment;
  g.fillText('THE CLOCKWORK CONDUCTOR', centerX, y - 8);

  // Portrait medallion rides the left end of the bar.
  medallion(g, portrait, x - 22, y + 11, 17);

  const gap = 6;
  const segW = (barW - gap * 2) / 3;
  for (let i = 0; i < 3; i++) {
    const sx = x + i * (segW + gap);
    roundRect(g, sx, y, segW, 14, 3);
    g.fillStyle = 'rgba(43,29,46,0.62)';
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = COLORS.brassDark;
    g.stroke();

    const hp = bossPhaseHp(state, i);
    if (hp > 0) {
      const ratio = hp / BOSS_HP_PER_PHASE;
      roundRect(g, sx + 2, y + 2, (segW - 4) * ratio, 10, 2);
      g.fillStyle = i === phaseIndex ? COLORS.gold : COLORS.brass;
      g.fill();
    }

    // Rivets at the segment ends.
    g.fillStyle = COLORS.brass;
    for (const rx of [sx + 2, sx + segW - 2]) {
      g.beginPath();
      g.arc(rx, y + 7, 1.4, 0, Math.PI * 2);
      g.fill();
    }
  }
  if (state.invuln > 0) {
    g.globalAlpha = 0.25 + Math.abs(Math.sin(state.invuln * 22)) * 0.4;
    roundRect(g, x, y, barW, 14, 3);
    g.fillStyle = COLORS.white;
    g.fill();
    g.globalAlpha = 1;
  }

  // Phase label under the bar.
  const label = bossPhaseLabel(state);
  g.font = uiFont(10, 'bold');
  g.lineWidth = 3;
  g.strokeStyle = COLORS.ink;
  g.strokeText(label.toUpperCase(), centerX, y + 27);
  g.fillStyle = COLORS.gold;
  g.fillText(label.toUpperCase(), centerX, y + 27);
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
    g.fillStyle = COLORS.brass;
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
  g.lineWidth = 2.5;
  g.strokeStyle = COLORS.gold;
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = COLORS.ink;
  g.beginPath();
  g.arc(cx, cy, r + 2, 0, Math.PI * 2);
  g.stroke();
}

// --- Intro banter -------------------------------------------------------

export interface BossBanter {
  lines: DialogLine[];
  index: number;
  chars: number;
  t: number;
}

export function createBossBanter(lines: DialogLine[]): BossBanter {
  return { lines, index: 0, chars: 0, t: 0 };
}

export function banterLine(banter: BossBanter): DialogLine | undefined {
  return banter.lines[banter.index];
}

export function banterComplete(banter: BossBanter): boolean {
  return banter.index >= banter.lines.length;
}

/**
 * Advance the typewriter. `advance` is a confirm press: it finishes the
 * current line, and moves on once the line is already whole.
 */
export function stepBossBanter(
  banter: BossBanter,
  dt: number,
  advance: boolean,
): BossBanter {
  const t = banter.t + dt;
  const line = banterLine(banter);
  if (!line) return { ...banter, t };
  const whole = banter.chars >= line.text.length;
  if (advance) {
    if (!whole) return { ...banter, chars: line.text.length, t };
    return { ...banter, index: banter.index + 1, chars: 0, t };
  }
  if (whole) return { ...banter, t };
  return { ...banter, chars: Math.min(line.text.length, banter.chars + dt * 48), t };
}

export function drawBossBanter(
  g: CanvasRenderingContext2D,
  banter: BossBanter,
  getAsset: (name: string) => HTMLImageElement | undefined,
  width: number,
  height: number,
): void {
  const line = banterLine(banter);
  if (!line) return;

  const w = Math.min(620, width - 56);
  const h = 128;
  const x = Math.round((width - w) / 2);
  const y = height - h - 32;
  drawPanel(g, x, y, w, h);

  const portrait = getAsset(line.portrait);
  const cx = x + 52;
  const cy = y + h / 2;
  const r = 34;
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  if (portrait && portrait.width > 0) {
    const scale = Math.max((r * 2) / portrait.width, (r * 2) / portrait.height);
    const dw = portrait.width * scale;
    const dh = portrait.height * scale;
    g.drawImage(portrait, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    g.fillStyle = COLORS.brass;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  g.restore();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.lineWidth = 3;
  g.strokeStyle = COLORS.gold;
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = COLORS.ink;
  g.beginPath();
  g.arc(cx, cy, r + 2, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = COLORS.ink;
  g.font = displayFont(16);
  g.fillText(SPEAKER_NAMES[line.speaker] ?? 'Pip', x + 100, y + 30);

  g.font = uiFont(12);
  const typed = line.text.slice(0, Math.floor(banter.chars));
  const wrapped = wrapText(g, typed, w - 130);
  wrapped.slice(0, 4).forEach((text, i) => {
    g.fillText(text, x + 100, y + 52 + i * 18);
  });

  if (banter.chars >= line.text.length && Math.sin(banter.t * 5) > -0.2) {
    g.font = uiFont(10);
    g.fillStyle = COLORS.brassDark;
    g.textAlign = 'right';
    g.fillText('Enter / tap to continue', x + w - 16, y + h - 12);
    g.textAlign = 'left';
  }
}

const SPEAKER_NAMES: Record<string, string> = {
  postmaster: 'Sky-Postmaster Badger',
  kitsune: 'Pip the Fox Courier',
  conductor: 'The Clockwork Conductor',
};

// --- Phase banner -------------------------------------------------------

export function drawPhaseBanner(
  g: CanvasRenderingContext2D,
  label: string,
  remaining: number,
  width: number,
): void {
  if (remaining <= 0) return;
  const alpha = Math.min(1, remaining / 0.5);
  g.save();
  g.globalAlpha = alpha;
  g.textAlign = 'center';
  g.font = uiFont(10, 'bold');
  g.lineWidth = 3;
  g.strokeStyle = COLORS.ink;
  g.strokeText('THE CONDUCTOR WINDS UP', width / 2, 112);
  g.fillStyle = COLORS.parchment;
  g.fillText('THE CONDUCTOR WINDS UP', width / 2, 112);
  g.font = displayFont(24);
  g.lineWidth = 5;
  g.strokeStyle = COLORS.ink;
  g.strokeText(label, width / 2, 138);
  g.fillStyle = COLORS.gold;
  g.fillText(label, width / 2, 138);
  g.restore();
  g.textAlign = 'left';
}
