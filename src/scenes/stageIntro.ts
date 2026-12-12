/** Parcel-card dialog before a stage: portrait, speaker and typed text. */

import type { Game, Scene } from '../game';
import type { LevelDef } from '../levels/types';
import { COLORS, displayFont, uiFont } from '../ui/theme';
import { drawPanel, wrapText } from '../ui/widgets';

const SPEAKER_NAMES: Record<string, string> = {
  postmaster: 'Sky-Postmaster Badger',
  kitsune: 'Pip the Fox Courier',
  conductor: 'The Clockwork Conductor',
};

export class StageIntroScene implements Scene {
  readonly name = 'stageIntro';
  private lineIndex = 0;
  private chars = 0;
  private t = 0;

  constructor(private level: LevelDef) {}

  enter(game: Game): void {
    game.audio.playMusic(this.level.music);
  }

  update(dt: number, game: Game): void {
    this.t += dt;
    const lines = this.level.intro;
    if (lines.length === 0) {
      this.goToPlay(game);
      return;
    }
    const line = lines[Math.min(this.lineIndex, lines.length - 1)];
    const complete = this.chars >= line.text.length;
    if (!complete) {
      this.chars = Math.min(line.text.length, this.chars + dt * 48);
      if (game.input.justPressed('confirm') || game.input.justPressed('jump') || game.input.pointer.pressed) {
        this.chars = line.text.length;
      }
      return;
    }
    if (game.input.justPressed('confirm') || game.input.justPressed('jump') || game.input.pointer.pressed || game.input.justPressed('dash')) {
      game.audio.playSfx('select');
      this.lineIndex++;
      this.chars = 0;
      if (this.lineIndex >= lines.length) this.goToPlay(game);
    }
  }

  private goToPlay(game: Game): void {
    void import('./play').then(({ PlayScene }) => game.replace(new PlayScene(this.level.id)));
  }

  renderUI(g: CanvasRenderingContext2D, game: Game): void {
    game.drawCover(g, game.assets.get(this.level.backdrop));
    g.fillStyle = 'rgba(26,17,32,0.35)';
    g.fillRect(0, 0, game.width, game.height);

    const lines = this.level.intro;
    const line = lines[Math.min(this.lineIndex, Math.max(0, lines.length - 1))];
    if (!line) return;

    const w = Math.min(620, game.width - 56);
    const h = 128;
    const x = Math.round((game.width - w) / 2);
    const y = game.height - h - 32;
    drawPanel(g, x, y, w, h);

    const portrait = game.assets.get(line.portrait);
    const cx = x + 52;
    const cy = y + h / 2;
    const r = 34;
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
      g.fillStyle = COLORS.foxOrange;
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
    const typed = line.text.slice(0, Math.floor(this.chars));
    const wrapped = wrapText(g, typed, w - 130);
    wrapped.slice(0, 4).forEach((text, i) => {
      g.fillText(text, x + 100, y + 52 + i * 18);
    });

    if (this.chars >= line.text.length) {
      const blink = Math.sin(this.t * 5) > -0.2;
      if (blink) {
        g.font = uiFont(10);
        g.fillStyle = COLORS.brassDark;
        g.textAlign = 'right';
        g.fillText('Enter / tap to continue', x + w - 16, y + h - 12);
        g.textAlign = 'left';
      }
    }
  }
}
