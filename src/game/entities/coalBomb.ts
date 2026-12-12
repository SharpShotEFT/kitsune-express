/**
 * Glowing coal bomb for the Conductor fight. It bounces around the deck; a
 * stomp or a Scarf Dash knocks it toward the furnace, and any other touch
 * burns the fox. The play scene checks whether a launched bomb reaches the
 * furnace mouth, because that is the only thing that damages the boss.
 */

import { rectsOverlap } from '../../engine/collision';
import { COLORS } from '../../ui/theme';
import { stompBounce } from '../rules';
import { Entity, type EntityHost } from './base';

const GRAVITY = 700;
const MAX_FALL = 320;
const LIFETIME = 12;

export class CoalBomb extends Entity {
  vx = 0;
  vy = 0;
  /** True once the player has knocked it toward the furnace. */
  launched = false;
  private t = 0;
  private flash = 0;
  private furnaceX: number;
  private furnaceY: number;

  constructor(x: number, y: number, furnaceX = x + 7, furnaceY = y) {
    super(x, y, 14, 14);
    this.furnaceX = furnaceX;
    this.furnaceY = furnaceY;
  }

  update(dt: number, host: EntityHost): void {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);

    this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
    const dx = this.vx * dt;
    const dy = this.vy * dt;
    this.x += dx;
    this.y += dy;

    // Deck and platforms: bounce, keeping most of the horizontal roll.
    if (host.isSolidAt(this.x + this.w / 2, this.y + this.h + 1)) {
      this.y -= dy;
      this.vy = Math.abs(this.vy) > 40 ? -this.vy * 0.45 : 0;
      this.vx *= 0.88;
    }
    if (host.isSolidAt(this.x - 1, this.y + this.h / 2)) {
      this.x -= dx;
      this.vx = Math.abs(this.vx);
    } else if (host.isSolidAt(this.x + this.w + 1, this.y + this.h / 2)) {
      this.x -= dx;
      this.vx = -Math.abs(this.vx);
    }

    // Once knocked toward the furnace the coal is harmless: gating here stops
    // a rising bomb from burning the player and stops a dash overlap on later
    // ticks from knocking, freezing and sounding again.
    if (!this.launched && rectsOverlap(host.player, this.rect)) {
      const player = host.player;
      const fallingOnTop = player.vy > 0 && player.y + player.h - this.y <= 11;
      if (player.dashing) {
        this.knock(230);
        host.hitStop(0.04);
        host.playSfx('dash');
        host.spawnParticles('spark', this.x + this.w / 2, this.y + this.h / 2, 7);
      } else if (fallingOnTop) {
        stompBounce(player);
        this.knock(190);
        host.hitStop(0.04);
        host.playSfx('stomp');
        host.spawnParticles('spark', this.x + this.w / 2, this.y, 5);
      } else {
        host.hurtPlayer(this.x + this.w / 2);
      }
    }

    if (this.t > LIFETIME) this.dead = true;
  }

  /** Aim the coal at the furnace mouth with an upward kick the player earned. */
  private knock(limit: number): void {
    this.launched = true;
    this.flash = 0.22;
    const rise = Math.max(24, this.y - this.furnaceY);
    this.vy = -Math.min(340, Math.sqrt(2 * GRAVITY * (rise + 14)));
    const offset = this.furnaceX - (this.x + this.w / 2);
    this.vx = Math.max(-limit, Math.min(limit, offset * 1.8));
  }

  draw(g: CanvasRenderingContext2D): void {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const pulse = 0.55 + Math.sin(this.t * 11) * 0.45;

    g.globalAlpha = 0.32 * pulse;
    g.fillStyle = COLORS.lanternGlow;
    g.beginPath();
    g.arc(cx, cy, 13, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;

    if (this.launched) {
      // Ember trail behind the kicked coal.
      g.globalAlpha = 0.5;
      g.fillStyle = COLORS.foxOrange;
      for (let i = 1; i <= 3; i++) {
        g.beginPath();
        g.arc(cx - this.vx * 0.008 * i, cy - this.vy * 0.008 * i, 3.5 - i, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    // The coal lump: an ink body with glowing cracks.
    g.fillStyle = COLORS.ink;
    g.strokeStyle = this.flash > 0 ? COLORS.gold : COLORS.brassDark;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx - 7, cy + 2);
    g.lineTo(cx - 5, cy - 5);
    g.lineTo(cx + 1, cy - 7);
    g.lineTo(cx + 6, cy - 3);
    g.lineTo(cx + 7, cy + 3);
    g.lineTo(cx + 2, cy + 7);
    g.lineTo(cx - 4, cy + 6);
    g.closePath();
    g.fill();
    g.stroke();

    g.fillStyle = this.flash > 0 ? COLORS.white : COLORS.foxOrange;
    g.globalAlpha = 0.6 + pulse * 0.4;
    g.fillRect(cx - 3, cy - 3, 2, 5);
    g.fillRect(cx + 1, cy - 1, 1.5, 4);
    g.fillRect(cx - 1, cy + 2, 2, 2);
    g.globalAlpha = 1;
    g.fillStyle = COLORS.gold;
    g.fillRect(cx - 2, cy - 1, 1.5, 1.5);
  }
}
