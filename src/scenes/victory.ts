/**
 * Victory screen: the full-bleed victory card with the run's totals and the
 * Play Again / World Map choices, shown once the Conductor is wound down.
 */

import type { Game, Scene } from '../game';
import { totalStamps, type SaveData } from '../engine/save';
import { formatTime } from '../engine/math';
import { COLORS, displayFont, uiFont } from '../ui/theme';
import { Button } from '../ui/widgets';

/** The sum of each stage's best time, the closest thing to a run total. */
function totalBestTime(save: SaveData): number {
  return Object.values(save.bestTimes).reduce((sum, ms) => sum + ms, 0);
}

export class VictoryScene implements Scene {
  readonly name = 'victory';
  private buttons: Button[] = [];
  private focus = 0;

  enter(game: Game): void {
    game.audio.playMusic('victory');
    game.audio.playSfx('victory');
    this.build(game);
  }

  private build(game: Game): void {
    const w = 180;
    const x = Math.round(game.width * 0.08);
    const y = Math.round(game.height * 0.44);
    this.buttons = [
      new Button('Play Again', x, y, w, 32, { primary: true }),
      new Button('World Map', x, y + 42, w, 32, { primary: false }),
    ];
    this.buttons.forEach((button, index) => {
      button.focused = index === this.focus;
    });
  }

  update(_dt: number, game: Game): void {
    this.build(game);
    const input = game.input;
    if (input.justPressed('up') || input.justPressed('down')) {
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
    if (input.justPressed('confirm')) this.activate(this.focus, game);
  }

  private activate(index: number, game: Game): void {
    game.audio.playSfx('select');
    if (index === 0) {
      void import('./stageIntro').then(({ StageIntroScene }) =>
        import('../levels').then(({ getLevel }) => {
          const level = getLevel(1);
          if (level) game.replace(new StageIntroScene(level));
        }),
      );
    } else {
      void import('./worldMap').then(({ WorldMapScene }) => game.replace(new WorldMapScene()));
    }
  }

  renderUI(g: CanvasRenderingContext2D, game: Game): void {
    this.build(game);
    game.drawCover(g, game.assets.get('victory-card.jpg'));
    g.fillStyle = 'rgba(43,29,46,0.12)';
    g.fillRect(0, 0, game.width, game.height);

    const x = Math.round(game.width * 0.08);
    g.save();
    g.font = displayFont(Math.min(64, Math.round(game.width * 0.05)));
    g.lineWidth = 6;
    g.strokeStyle = COLORS.ink;
    g.strokeText('Victory!', x, Math.round(game.height * 0.24));
    g.fillStyle = COLORS.gold;
    g.fillText('Victory!', x, Math.round(game.height * 0.24));
    g.restore();

    const stamps = totalStamps(game.save);
    const stats = `Golden Stamps ${stamps}/12   ·   Letters ${game.save.letters}   ·   Total time ${formatTime(totalBestTime(game.save))}`;
    g.font = uiFont(13, 'bold');
    g.lineWidth = 3;
    g.strokeStyle = COLORS.ink;
    g.strokeText(stats, x, Math.round(game.height * 0.3));
    g.fillStyle = COLORS.parchment;
    g.fillText(stats, x, Math.round(game.height * 0.3));

    g.font = uiFont(11);
    g.lineWidth = 3;
    g.strokeStyle = COLORS.ink;
    g.strokeText('The Conductor is wound down and the sky-post is safe.', x, Math.round(game.height * 0.35));
    g.fillStyle = COLORS.gold;
    g.fillText('The Conductor is wound down and the sky-post is safe.', x, Math.round(game.height * 0.35));

    for (const button of this.buttons) button.draw(g);
  }
}
