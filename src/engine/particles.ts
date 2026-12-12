/**
 * Lightweight pooled particle system for dust, sparks, chime glimmers and
 * stamp sparkles. Purely visual; update and draw never touch game state.
 */

import { COLORS } from '../ui/theme';
import { mulberry32, randRange } from './math';

export type ParticleKind = 'dust' | 'spark' | 'chime' | 'leaf' | 'hit' | 'stamp';

interface Particle {
  alive: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
}

const PALETTE: Record<ParticleKind, string> = {
  dust: COLORS.parchmentShade,
  spark: COLORS.gold,
  chime: COLORS.gold,
  leaf: COLORS.foxOrange,
  hit: COLORS.danger,
  stamp: COLORS.gold,
};

export class ParticleSystem {
  private pool: Particle[] = [];
  private rand = mulberry32(0x51f0);

  constructor(private capacity = 220) {}

  spawn(kind: ParticleKind, x: number, y: number, count = 6, dirX = 0, dirY = 0): void {
    for (let i = 0; i < count; i++) {
      const p = this.take();
      if (!p) return;
      const spread = kind === 'dust' ? 40 : 80;
      p.alive = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = dirX + randRange(this.rand, -spread, spread);
      p.vy = dirY + randRange(this.rand, -spread, spread * 0.5);
      p.maxLife = kind === 'dust' ? randRange(this.rand, 0.25, 0.5) : randRange(this.rand, 0.35, 0.8);
      p.life = p.maxLife;
      p.size = kind === 'dust' ? randRange(this.rand, 1.5, 3.5) : randRange(this.rand, 1, 2.5);
      p.gravity = kind === 'chime' || kind === 'stamp' ? -60 : kind === 'leaf' ? 90 : 220;
    }
  }

  private take(): Particle | undefined {
    for (const p of this.pool) if (!p.alive) return p;
    if (this.pool.length >= this.capacity) return undefined;
    const p: Particle = {
      alive: false,
      kind: 'dust',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      gravity: 200,
    };
    this.pool.push(p);
    return p;
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.5 * dt;
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    for (const p of this.pool) {
      if (!p.alive) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      g.globalAlpha = alpha;
      g.fillStyle = PALETTE[p.kind];
      if (p.kind === 'chime' || p.kind === 'stamp') {
        g.fillRect(p.x - p.size / 2, p.y - p.size, p.size, p.size * 2);
        g.fillRect(p.x - p.size, p.y - p.size / 2, p.size * 2, p.size);
      } else {
        g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    g.globalAlpha = 1;
  }
}
