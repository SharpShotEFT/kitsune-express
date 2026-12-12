/** Title screen: full-bleed key art with the crisp title and menu UI. */

import type { Game, Scene } from '../game';
import { COLORS, displayFont, uiFont } from '../ui/theme';
import { Button, drawKeycap, drawPanel, roundRect } from '../ui/widgets';

export class TitleScene implements Scene {
  readonly name = 'title';
  private buttons: Button[] = [];
  private focus = 0;
  private showControls = false;
  private layoutWidth = 0;
  private layoutHeight = 0;

  enter(game: Game): void {
    game.audio.playMusic('title');
    this.layout(game);
  }

  private layout(game: Game): void {
    if (this.layoutWidth === game.width && this.layoutHeight === game.height) return;
    this.layoutWidth = game.width;
    this.layoutHeight = game.height;
    const x = Math.round(game.width * 0.06);
    const y = Math.round(game.height * 0.52);
    const w = Math.min(200, Math.round(game.width * 0.22));
    this.buttons = [
      new Button('Play', x, y, w, 34, { primary: true }),
      new Button('Controls', x, y + 44, w, 34, { primary: false }),
    ];
    this.syncFocus();
  }

  private syncFocus(): void {
    this.buttons.forEach((b, i) => {
      b.focused = i === this.focus;
    });
  }

  update(_dt: number, game: Game): void {
    this.layout(game);
    const input = game.input;
    if (this.showControls) {
      // The overlay draws a Close button, so a pointer press must dismiss it
      // too instead of only the keyboard.
      if (input.justPressed('back') || input.justPressed('confirm') || input.pointer.pressed) {
        this.showControls = false;
        game.audio.playSfx('select');
      }
      return;
    }
    if (input.justPressed('up') || input.justPressed('left')) {
      this.focus = (this.focus + this.buttons.length - 1) % this.buttons.length;
      this.syncFocus();
      game.audio.playSfx('select');
    }
    if (input.justPressed('down') || input.justPressed('right')) {
      this.focus = (this.focus + 1) % this.buttons.length;
      this.syncFocus();
      game.audio.playSfx('select');
    }
    for (const [index, button] of this.buttons.entries()) {
      button.hovered = button.contains(input.pointer.x, input.pointer.y);
      if (button.hovered && input.pointer.pressed) {
        this.focus = index;
        this.syncFocus();
        this.activate(index, game);
        return;
      }
    }
    if (input.justPressed('confirm')) this.activate(this.focus, game);
  }

  private activate(index: number, game: Game): void {
    game.audio.ensure();
    game.audio.playSfx('select');
    if (index === 0) {
      void import('./worldMap').then(({ WorldMapScene }) => game.replace(new WorldMapScene()));
    } else {
      this.showControls = true;
    }
  }

  renderUI(g: CanvasRenderingContext2D, game: Game): void {
    this.layout(game);
    game.drawCover(g, game.assets.get('title-key-art.jpg'));

    // Warm haze so the title reads over the illustration.
    const haze = g.createLinearGradient(0, 0, game.width * 0.7, game.height);
    haze.addColorStop(0, 'rgba(246,234,210,0.30)');
    haze.addColorStop(1, 'rgba(43,29,46,0.10)');
    g.fillStyle = haze;
    g.fillRect(0, 0, game.width, game.height);

    const x = Math.round(game.width * 0.06);
    const titleSize = Math.max(36, Math.min(72, Math.round(game.width * 0.055)));
    g.save();
    g.font = displayFont(titleSize);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(43,29,46,0.45)';
    g.shadowBlur = 10;
    g.shadowOffsetY = 4;
    g.lineWidth = Math.max(4, titleSize * 0.1);
    g.strokeStyle = COLORS.ink;
    g.strokeText('Kitsune Express', x, Math.round(game.height * 0.28));
    g.fillStyle = COLORS.gold;
    g.fillText('Kitsune Express', x, Math.round(game.height * 0.28));
    g.shadowColor = 'transparent';
    g.font = displayFont(Math.round(titleSize * 0.32), 'normal');
    g.fillStyle = COLORS.ink;
    g.fillText('A Sky-Post Adventure', x + 4, Math.round(game.height * 0.28) + Math.round(titleSize * 0.42));
    g.restore();

    for (const button of this.buttons) button.draw(g);

    // The hint sits over the key art, which is dark in places: a parchment
    // pill keeps it readable on every part of the illustration.
    g.font = uiFont(10);
    const hint = 'Arrows / WASD move  ·  Space jump  ·  Shift dash';
    const hintY = game.height - 18;
    const hintW = g.measureText(hint).width;
    roundRect(g, x - 7, hintY - 12, hintW + 14, 19, 9);
    g.fillStyle = 'rgba(246,234,210,0.88)';
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(43,29,46,0.55)';
    g.stroke();
    g.fillStyle = COLORS.ink;
    g.fillText(hint, x, hintY);

    if (this.showControls) this.drawControls(g, game);
  }

  private drawControls(g: CanvasRenderingContext2D, game: Game): void {
    g.fillStyle = 'rgba(26,17,32,0.55)';
    g.fillRect(0, 0, game.width, game.height);
    const w = Math.min(460, game.width - 48);
    const h = 286;
    const x = Math.round((game.width - w) / 2);
    const y = Math.round((game.height - h) / 2);
    drawPanel(g, x, y, w, h);
    g.fillStyle = COLORS.ink;
    g.font = displayFont(22);
    g.fillText('Controls', x + 20, y + 32);
    g.font = uiFont(12);
    const rows: Array<[string[], string]> = [
      [['←', '→', 'A', 'D'], 'Move'],
      [['Space', 'Z', 'W', '↑'], 'Jump (hold for height)'],
      [['Shift', 'X', 'J', 'K'], 'Scarf Dash (8 directions)'],
      [['P', 'Esc'], 'Pause'],
      [['Enter'], 'Confirm in menus'],
    ];
    let rowY = y + 56;
    for (const [keys, label] of rows) {
      let keyX = x + 20;
      for (const key of keys) keyX += drawKeycap(g, key, keyX, rowY) + 4;
      g.fillStyle = COLORS.ink;
      g.font = uiFont(12);
      g.fillText(label, x + 190, rowY + 11);
      rowY += 26;
    }
    g.font = uiFont(11);
    g.fillStyle = COLORS.brassDark;
    g.fillText('On touch screens: on-screen d-pad, Jump and Dash.', x + 20, rowY + 8);
    roundRect(g, x + w - 108, y + h - 42, 88, 26, 4);
    g.fillStyle = COLORS.crimson;
    g.fill();
    g.fillStyle = COLORS.parchment;
    g.font = uiFont(11, 'bold');
    g.textAlign = 'center';
    g.fillText('Close', x + w - 64, y + h - 24);
    g.textAlign = 'left';
  }
}
