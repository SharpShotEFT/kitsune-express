/** Pause overlay: resume, sound, unlock-all testing toggle, restart, map. */

import type { Game, Scene } from '../game';
import type { PlayScene } from './play';
import { COLORS, displayFont, uiFont } from '../ui/theme';
import { Button, drawPanel } from '../ui/widgets';

export class PauseScene implements Scene {
  readonly name = 'pause';
  readonly transparent = true;
  private focus = 0;
  private buttons: Button[] = [];

  constructor(private play: PlayScene) {}

  enter(game: Game): void {
    game.audio.playSfx('pause');
    this.build(game);
  }

  private build(game: Game): Button[] {
    const w = 260;
    const h = 32;
    const x = Math.round((game.width - w) / 2);
    const y0 = Math.round(game.height / 2) - 96;
    const labels = [
      'Resume',
      `Sound: ${game.save.muted ? 'Off' : 'On'}`,
      `Unlock All Stages: ${game.save.unlockAll ? 'On' : 'Off'}`,
      'Restart Stage',
      'World Map',
    ];
    this.buttons = labels.map((label, i) => {
      const button = new Button(label, x, y0 + i * 40, w, h, { primary: i === 0 });
      button.focused = i === this.focus;
      return button;
    });
    return this.buttons;
  }

  update(_dt: number, game: Game): void {
    this.build(game);
    const input = game.input;
    if (input.justPressed('up')) {
      this.focus = (this.focus + this.buttons.length - 1) % this.buttons.length;
      game.audio.playSfx('select');
    }
    if (input.justPressed('down')) {
      this.focus = (this.focus + 1) % this.buttons.length;
      game.audio.playSfx('select');
    }
    if (input.justPressed('pause') || input.justPressed('back')) {
      game.pop();
      return;
    }
    for (const [index, button] of this.buttons.entries()) {
      button.hovered = button.contains(input.pointer.x, input.pointer.y);
      if (button.hovered && input.pointer.pressed) {
        this.focus = index;
        this.activate(index, game);
        return;
      }
    }
    if (input.justPressed('confirm')) this.activate(this.focus, game);
  }

  private activate(index: number, game: Game): void {
    game.audio.playSfx('select');
    switch (index) {
      case 0:
        game.pop();
        break;
      case 1:
        game.save.muted = !game.save.muted;
        game.audio.setMuted(game.save.muted);
        game.persist();
        break;
      case 2:
        game.save.unlockAll = !game.save.unlockAll;
        game.persist();
        break;
      case 3:
        void import('./play').then(({ PlayScene }) => game.replace(new PlayScene(this.play.levelId)));
        break;
      case 4:
        void import('./worldMap').then(({ WorldMapScene }) => game.replace(new WorldMapScene()));
        break;
    }
  }

  renderUI(g: CanvasRenderingContext2D, game: Game): void {
    g.fillStyle = 'rgba(26,17,32,0.6)';
    g.fillRect(0, 0, game.width, game.height);
    const panelW = 320;
    const panelH = 300;
    const px = Math.round((game.width - panelW) / 2);
    const py = Math.round((game.height - panelH) / 2);
    drawPanel(g, px, py, panelW, panelH);
    g.fillStyle = COLORS.ink;
    g.font = displayFont(24);
    g.textAlign = 'center';
    g.fillText('Paused', game.width / 2, py + 38);
    g.font = uiFont(10);
    g.fillStyle = COLORS.brassDark;
    g.fillText(this.play.levelName, game.width / 2, py + 56);
    g.textAlign = 'left';
    for (const button of this.buttons) button.draw(g);
  }
}
