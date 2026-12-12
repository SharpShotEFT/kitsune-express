/** Postmaster summary after a stage: time, best, stamps and letters. */

import type { Game, Scene } from '../game';
import { LEVELS, getLevel } from '../levels';
import type { LevelDef } from '../levels/types';
import { recordStageClear } from '../engine/save';
import { formatTime } from '../engine/math';
import { COLORS, displayFont, uiFont } from '../ui/theme';
import { Button, drawPanel } from '../ui/widgets';

export class StageClearScene implements Scene {
  readonly name = 'stageClear';
  private t = 0;
  private focus = 0;
  private buttons: Button[] = [];
  private isNewBest = false;

  constructor(
    private level: LevelDef,
    private timeMs: number,
    private stamps: boolean[],
    private letters: number,
    private boss: boolean,
  ) {}

  enter(game: Game): void {
    const key = String(this.level.id);
    const previous = game.save.bestTimes[key];
    this.isNewBest = previous === undefined || this.timeMs < previous;
    game.save = recordStageClear(game.save, this.level.id, this.timeMs, this.stamps, this.letters);
    game.persist();
    game.audio.playMusic('clear');
    game.audio.playSfx('victory');
  }

  private build(game: Game): void {
    const w = 180;
    const x = Math.round((game.width - w) / 2);
    const y = Math.round(game.height * 0.72);
    const labels = this.boss ? ['Claim Victory', 'World Map'] : ['Next Stage', 'World Map'];
    this.buttons = labels.map((label, i) => {
      const button = new Button(label, x + i * (w + 12) - (w + 12) / 2, y, w, 32, { primary: i === 0 });
      button.focused = i === this.focus;
      return button;
    });
  }

  update(dt: number, game: Game): void {
    this.t += dt;
    this.build(game);
    const input = game.input;
    if (input.justPressed('left') || input.justPressed('right')) {
      this.focus = (this.focus + 1) % this.buttons.length;
      game.audio.playSfx('select');
    }
    for (const [index, button] of this.buttons.entries()) {
      button.hovered = button.contains(input.pointer.x, input.pointer.y);
      if (button.hovered && input.pointer.pressed) {
        this.activate(index, game);
        return;
      }
    }
    if (input.justPressed('confirm') && this.t > 0.4) this.activate(this.focus, game);
  }

  private activate(index: number, game: Game): void {
    game.audio.playSfx('select');
    if (index === 1) {
      void import('./worldMap').then(({ WorldMapScene }) => game.replace(new WorldMapScene()));
      return;
    }
    if (this.boss) {
      void import('./victory').then(({ VictoryScene }) => game.replace(new VictoryScene()));
      return;
    }
    const next = getLevel(this.level.id + 1) ?? LEVELS[0];
    void import('./stageIntro').then(({ StageIntroScene }) => game.replace(new StageIntroScene(next)));
  }

  renderUI(g: CanvasRenderingContext2D, game: Game): void {
    game.drawCover(g, game.assets.get(this.level.backdrop));
    g.fillStyle = 'rgba(26,17,32,0.45)';
    g.fillRect(0, 0, game.width, game.height);

    const w = Math.min(500, game.width - 48);
    const h = 260;
    const x = Math.round((game.width - w) / 2);
    const y = Math.round((game.height - h) / 2) - 20;
    drawPanel(g, x, y, w, h);

    const portrait = game.assets.get('postmaster-portrait.jpg');
    const cx = x + 54;
    const cy = y + 58;
    const r = 30;
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    if (portrait) {
      const scale = Math.max((r * 2) / portrait.width, (r * 2) / portrait.height);
      const dw = portrait.width * scale;
      const dh = portrait.height * scale;
      g.drawImage(portrait, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
      g.fillStyle = COLORS.stone;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    g.restore();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.strokeStyle = COLORS.gold;
    g.stroke();

    g.fillStyle = COLORS.ink;
    g.font = displayFont(22);
    g.fillText('Stage Clear!', x + 100, y + 42);
    g.font = uiFont(11);
    g.fillStyle = COLORS.brassDark;
    g.fillText(`${this.level.name} · delivered`, x + 100, y + 60);

    const rows: Array<[string, string]> = [
      ['Time', formatTime(this.timeMs)],
      ['Best', formatTime(Math.min(this.timeMs, game.save.bestTimes[String(this.level.id)] ?? this.timeMs))],
      ['Golden Stamps', `${this.stamps.filter(Boolean).length}/3`],
      ['Letters', String(this.letters)],
    ];
    let rowY = y + 90;
    g.font = uiFont(12);
    for (const [label, value] of rows) {
      g.fillStyle = COLORS.brassDark;
      g.fillText(label, x + 100, rowY);
      g.fillStyle = COLORS.ink;
      g.font = uiFont(12, 'bold');
      g.fillText(value, x + 250, rowY);
      g.font = uiFont(12);
      rowY += 22;
    }
    if (this.isNewBest) {
      g.fillStyle = COLORS.crimson;
      g.font = uiFont(10, 'bold');
      g.fillText('New best time!', x + 320, y + 90);
    }
    for (const button of this.buttons) button.draw(g);
  }
}
