/**
 * Victory screen (minimal for the foundation part): full-bleed victory card
 * with the run's totals and Play Again / World Map choices.
 */

import type { Game, Scene } from '../game';
import { totalStamps } from '../engine/save';
import { COLORS, displayFont, uiFont } from '../ui/theme';
import { Button } from '../ui/widgets';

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
    const y = Math.round(game.height * 0.62);
    this.buttons = [
      new Button('Play Again', x, y, w, 32, { primary: true }),
      new Button('World Map', x, y + 42, w, 32, { primary: false }),
    ];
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
    g.strokeText('Victory!', x, Math.round(game.height * 0.3));
    g.fillStyle = COLORS.gold;
    g.fillText('Victory!', x, Math.round(game.height * 0.3));
    g.restore();

    g.font = uiFont(13);
    g.fillStyle = COLORS.ink;
    g.fillText(
      `Golden Stamps ${totalStamps(game.save)}/12   ·   Letters ${game.save.letters}`,
      x,
      Math.round(game.height * 0.37),
    );
    g.font = uiFont(11);
    g.fillStyle = COLORS.brassDark;
    g.fillText('The sky-post is safe, and the Conductor is wound down.', x, Math.round(game.height * 0.42));

    for (const button of this.buttons) button.draw(g);
  }
}
