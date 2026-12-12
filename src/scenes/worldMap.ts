/** Sky-Chart world map: four stage pins over the illustrated map. */

import type { Game, Scene } from '../game';
import { LEVELS } from '../levels';
import type { LevelDef } from '../levels/types';
import { isStageUnlocked, stampCount } from '../engine/save';
import { formatTime } from '../engine/math';
import { COLORS, displayFont, uiFont } from '../ui/theme';
import { drawLock, drawPanel } from '../ui/widgets';

interface Pin {
  x: number;
  y: number;
  r: number;
}

const PIN_SPOTS: Array<[number, number]> = [
  [0.16, 0.62],
  [0.38, 0.55],
  [0.6, 0.66],
  [0.82, 0.58],
];

export class WorldMapScene implements Scene {
  readonly name = 'worldMap';
  private selected = 0;
  private pins: Pin[] = [];
  private toast = '';
  private toastTimer = 0;
  private t = 0;

  enter(game: Game): void {
    game.audio.playMusic('worldMap');
    // Start on the furthest unlocked stage.
    let index = 0;
    for (let i = 0; i < LEVELS.length; i++) if (isStageUnlocked(game.save, LEVELS[i].id)) index = i;
    this.selected = index;
  }

  private layout(game: Game): void {
    this.pins = PIN_SPOTS.map(([fx, fy]) => ({
      x: Math.round(game.width * fx),
      y: Math.round(game.height * fy),
      r: 20,
    }));
  }

  update(dt: number, game: Game): void {
    this.t += dt;
    this.layout(game);
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    const input = game.input;

    // Escape maps to both 'pause' and 'back': only P (pause alone) toggles the
    // testing shortcut, so Escape just leaves for the title as the hint says.
    if (input.justPressed('pause') && !input.justPressed('back')) {
      game.save.unlockAll = !game.save.unlockAll;
      game.persist();
      this.toast = game.save.unlockAll ? 'All stages unlocked' : 'Stages locked again';
      this.toastTimer = 2;
      game.audio.playSfx('stamp');
    }

    if (input.justPressed('left') || input.justPressed('up')) {
      this.selected = (this.selected + LEVELS.length - 1) % LEVELS.length;
      game.audio.playSfx('select');
    }
    if (input.justPressed('right') || input.justPressed('down')) {
      this.selected = (this.selected + 1) % LEVELS.length;
      game.audio.playSfx('select');
    }

    for (const [index, pin] of this.pins.entries()) {
      const hovered =
        Math.hypot(input.pointer.x - pin.x, input.pointer.y - pin.y) <= pin.r + 8;
      if (hovered && input.pointer.pressed) {
        this.selected = index;
        this.play(game, index);
        return;
      }
      if (hovered && index !== this.selected) this.selected = index;
    }

    if (input.justPressed('confirm')) this.play(game, this.selected);
    if (input.justPressed('back')) {
      void import('./title').then(({ TitleScene }) => game.replace(new TitleScene()));
    }
  }

  private play(game: Game, index: number): void {
    const level = LEVELS[index];
    if (!level) return;
    if (!isStageUnlocked(game.save, level.id)) {
      this.toast = 'Clear the stage before it to unlock this route';
      this.toastTimer = 2;
      game.audio.playSfx('hurt');
      return;
    }
    game.audio.playSfx('select');
    void import('./stageIntro').then(({ StageIntroScene }) => game.replace(new StageIntroScene(level)));
  }

  renderUI(g: CanvasRenderingContext2D, game: Game): void {
    this.layout(game);
    game.drawCover(g, game.assets.get('world-map-bg.jpg'));
    g.fillStyle = 'rgba(43,29,46,0.12)';
    g.fillRect(0, 0, game.width, game.height);

    g.save();
    g.font = displayFont(Math.min(40, Math.round(game.width * 0.03)));
    g.lineWidth = 5;
    g.strokeStyle = COLORS.ink;
    g.strokeText('Sky-Chart', 28, 48);
    g.fillStyle = COLORS.gold;
    g.fillText('Sky-Chart', 28, 48);
    g.restore();
    g.font = uiFont(12);
    g.fillStyle = COLORS.ink;
    g.fillText('Choose a route. Clear a stage to unlock the next.', 30, 68);

    for (const [index, pin] of this.pins.entries()) {
      this.drawPin(g, game, LEVELS[index], pin, index === this.selected);
    }

    g.font = uiFont(10);
    g.fillStyle = 'rgba(43,29,46,0.8)';
    g.fillText('Arrows select  ·  Enter play  ·  P unlock all  ·  Esc title', 28, game.height - 16);

    if (this.toastTimer > 0) {
      const w = Math.max(180, g.measureText(this.toast).width + 32);
      drawPanel(g, Math.round((game.width - w) / 2), game.height - 74, w, 30);
      g.fillStyle = COLORS.ink;
      g.font = uiFont(11, 'bold');
      g.textAlign = 'center';
      g.fillText(this.toast, game.width / 2, game.height - 54);
      g.textAlign = 'left';
    }
  }

  private drawPin(
    g: CanvasRenderingContext2D,
    game: Game,
    level: LevelDef,
    pin: Pin,
    selected: boolean,
  ): void {
    const unlocked = isStageUnlocked(game.save, level.id);
    const pulse = selected ? 1 + Math.sin(this.t * 4) * 0.08 : 1;
    const r = pin.r * pulse;

    if (selected) {
      g.globalAlpha = 0.35;
      g.fillStyle = COLORS.gold;
      g.beginPath();
      g.arc(pin.x, pin.y, r + 10, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    g.beginPath();
    g.arc(pin.x, pin.y, r, 0, Math.PI * 2);
    g.fillStyle = unlocked ? COLORS.parchment : COLORS.stone;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = selected ? COLORS.gold : COLORS.ink;
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = COLORS.ink;
    g.beginPath();
    g.arc(pin.x, pin.y, r - 3, 0, Math.PI * 2);
    g.stroke();

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (unlocked) {
      g.font = displayFont(20);
      g.fillStyle = COLORS.ink;
      g.fillText(String(level.id), pin.x, pin.y + 1);
    } else {
      drawLock(g, pin.x - 7, pin.y - 8, 14);
    }

    // Name plate
    const plateW = 132;
    const plateX = pin.x - plateW / 2;
    const plateY = pin.y + r + 8;
    drawPanel(g, plateX, plateY, plateW, unlocked ? 42 : 30, 'rgba(246,234,210,0.92)');
    g.fillStyle = COLORS.ink;
    g.font = uiFont(11, 'bold');
    g.fillText(level.name, pin.x, plateY + 14);
    if (unlocked) {
      g.font = uiFont(9);
      const best = game.save.bestTimes[String(level.id)];
      const stamps = stampCount(game.save, level.id);
      g.fillStyle = COLORS.brassDark;
      g.fillText(
        `${best === undefined ? '--:--.--' : formatTime(best)}   ·   Stamps ${stamps}/3`,
        pin.x,
        plateY + 30,
      );
    } else {
      g.font = uiFont(9);
      g.fillStyle = COLORS.brassDark;
      g.fillText('Locked', pin.x, plateY + 24);
    }
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
  }
}
