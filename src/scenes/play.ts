/**
 * The play scene: world simulation, camera, HUD, touch controls and the
 * bridge between the level data, the pure physics step and the entities.
 */

import { VIEW_H, VIEW_W, type Game, type Scene } from '../game';
import { getLevel } from '../levels';
import { levelHeightPx, levelTileMap, levelWidthPx, type EntitySpawn, type EntityType, type LevelDef } from '../levels/types';
import { Camera, type CameraBounds } from '../engine/camera';
import { ParticleSystem } from '../engine/particles';
import { solidAtRect, rectsOverlap, type Rect, type TileMap } from '../engine/collision';
import {
  CONSTANTS,
  createPlayerState,
  dashActive,
  stepPlayer,
  type InputState,
  type PlayerState,
} from '../game/physics';
import { dashReady, hurtPlayer, refreshDash } from '../game/rules';
import { bossPhaseLabel, type BossEvent, type BossPhase } from '../game/boss';
import { PlayerRenderer } from '../game/player';
import { gear, type Entity, type EntityHost, type ParticleKind } from '../game/entities/base';
import { Beetle } from '../game/entities/beetle';
import { Drone } from '../game/entities/drone';
import { Lantern } from '../game/entities/lantern';
import { CableCar } from '../game/entities/cableCar';
import { CrumbleTile } from '../game/entities/crumbleTile';
import { Updraft } from '../game/entities/updraft';
import { CrackedWall } from '../game/entities/crackedWall';
import { Stamp } from '../game/entities/stamp';
import { Letter } from '../game/entities/letter';
import { GearPlatform } from '../game/entities/gearPlatform';
import { GoalPost } from '../game/entities/goalPost';
import { CoalBomb } from '../game/entities/coalBomb';
import { SteamVent } from '../game/entities/steamVent';
import { Conductor, CONDUCTOR_BANTER } from '../game/entities/conductor';
import {
  banterComplete,
  createBossBanter,
  drawBossBanter,
  drawBossBar,
  drawPhaseBanner,
  stepBossBanter,
  type BossBanter,
} from '../ui/bossHud';
import { drawHud, hudIconRects, type HudViewport } from '../ui/hud';
import { drawTouchControls, touchButtonAt, touchLayout } from '../ui/touchControls';
import { COLORS, uiFont } from '../ui/theme';
import type { Action } from '../engine/input';
import type { SfxName } from '../engine/audio';
import { recordStageClear } from '../engine/save';
import { drawPanel } from '../ui/widgets';

interface EntitySize {
  w: number;
  h: number;
}

const SIZES: Record<EntityType, EntitySize> = {
  beetle: { w: 14, h: 12 },
  drone: { w: 16, h: 12 },
  lantern: { w: 14, h: 18 },
  cableCar: { w: 40, h: 10 },
  crumbleTile: { w: 16, h: 16 },
  updraft: { w: 32, h: 64 },
  crackedWall: { w: 16, h: 32 },
  stamp: { w: 14, h: 14 },
  letter: { w: 12, h: 9 },
  gearPlatform: { w: 48, h: 10 },
  goalPost: { w: 14, h: 64 },
  coalBomb: { w: 14, h: 14 },
  steamVent: { w: 18, h: 8 },
  conductor: { w: 34, h: 34 },
};

/**
 * The solid rects the player collides with. Cracked walls step aside while a
 * dash is active so the dash can reach them; they break on overlap and are
 * solid again on the next step.
 */
export function playerSolids(entities: readonly Entity[], dashing: boolean): Rect[] {
  return entities
    .filter((e) => e.solid && !e.dead && !(dashing && e instanceof CrackedWall))
    .map((e) => e.rect);
}

export function createEntity(spawn: EntitySpawn, index: number): Entity | undefined {
  const size = SIZES[spawn.type];
  const props = spawn.props ?? {};
  // Updrafts are as tall as their level data says, so they must be measured
  // with props.height: using the default 64 sank tall ones under the map.
  const height = typeof props.height === 'number' ? props.height : size.h;
  const x = spawn.tx * 16 + Math.round((16 - size.w) / 2);
  const y = (spawn.ty + 1) * 16 - height;
  switch (spawn.type) {
    case 'beetle':
      return new Beetle(x, y);
    case 'drone':
      return new Drone(x, y);
    case 'lantern':
      return new Lantern(x, y, {
        cycle: typeof props.cycle === 'number' ? props.cycle : undefined,
        phase: typeof props.phase === 'number' ? props.phase : undefined,
      });
    case 'cableCar':
      return new CableCar(x, y, typeof props.distance === 'number' ? props.distance : 64);
    case 'crumbleTile':
      return new CrumbleTile(x, y);
    case 'updraft':
      return new Updraft(
        x,
        y,
        typeof props.width === 'number' ? props.width : undefined,
        typeof props.height === 'number' ? props.height : undefined,
      );
    case 'crackedWall':
      return new CrackedWall(x, y, size.w, size.h);
    case 'stamp':
      return new Stamp(x, y, String(props.id ?? `stamp-${index}`), props.hidden === true);
    case 'letter':
      return new Letter(x, y, String(props.id ?? `letter-${index}`));
    case 'gearPlatform':
      return new GearPlatform(x, y, {
        orbit: typeof props.orbit === 'number' ? props.orbit : undefined,
        speed: typeof props.speed === 'number' ? props.speed : undefined,
        phase: typeof props.phase === 'number' ? props.phase : undefined,
      });
    case 'goalPost':
      return new GoalPost(x, y);
    case 'coalBomb':
      return new CoalBomb(x, y);
    case 'steamVent':
      return new SteamVent(x, y);
    case 'conductor':
      return new Conductor(x, y);
  }
}

export class PlayScene implements Scene, EntityHost {
  readonly name = 'play';
  readonly levelId: number;
  readonly level: LevelDef;
  readonly camera = new Camera(VIEW_W, VIEW_H);

  private map: TileMap;
  private p: PlayerState;
  private entities: Entity[] = [];
  private particles = new ParticleSystem();
  private renderer = new PlayerRenderer();
  private game?: Game;
  private timeSec = 0;
  private stamps = [false, false, false];
  private letters = 0;
  private checkpointIndex = -1;
  private hitStopTimer = 0;
  private pendingClear = false;
  private toast = '';
  private toastTimer = 0;
  private touchPressed = new Set<Action>();
  private solids: Rect[] = [];
  private boss?: Conductor;
  private banter?: BossBanter;
  private phaseBanner = 0;
  private phaseLabel = '';
  private bossClearTimer = -1;

  constructor(levelId: number) {
    const level = getLevel(levelId);
    if (!level) throw new Error(`Unknown level ${levelId}`);
    this.levelId = levelId;
    this.level = level;
    this.map = levelTileMap(level);
    this.p = this.spawnPlayer(level.playerStart.tx, level.playerStart.ty);
    this.entities = level.entities
      .map((spawn, index) => createEntity(spawn, index))
      .filter((e): e is Entity => e !== undefined);
    this.boss = this.entities.find((e): e is Conductor => e instanceof Conductor);
    if (this.boss && level.boss === true) this.banter = createBossBanter(CONDUCTOR_BANTER);
    const b = this.bounds();
    this.camera.snapTo(this.p.x - VIEW_W / 2, this.p.y - VIEW_H / 2, b);
  }

  get player(): PlayerState {
    return this.p;
  }

  get levelName(): string {
    return this.level.name;
  }

  get time(): number {
    return this.timeSec;
  }

  enter(game: Game): void {
    this.game = game;
    game.audio.playMusic(this.level.music);
  }

  private spawnPlayer(tx: number, ty: number): PlayerState {
    const state = createPlayerState(tx * 16 + 3, (ty + 1) * 16 - CONSTANTS.playerHeight);
    state.invuln = 0.5;
    return state;
  }

  private bounds(): CameraBounds {
    return {
      minX: 0,
      minY: 0,
      maxX: Math.max(0, levelWidthPx(this.level) - VIEW_W),
      maxY: Math.max(0, levelHeightPx(this.level) - VIEW_H),
    };
  }

  private readInput(game: Game): InputState {
    const input = game.input;
    return {
      left: input.isDown('left'),
      right: input.isDown('right'),
      up: input.isDown('up'),
      down: input.isDown('down'),
      jump: input.isDown('jump'),
      jumpPressed: input.justPressed('jump'),
      dash: input.isDown('dash'),
      dashPressed: input.justPressed('dash'),
    };
  }

  private updateTouch(game: Game): void {
    this.touchPressed.clear();
    if (!game.input.touchMode) return;
    const layout = touchLayout(game.width, game.height);
    // Every held pointer counts, so left/right can stay down while a second
    // finger presses Jump or Dash.
    const held = new Set<Action>();
    for (const pointer of game.input.pointers()) {
      if (!pointer.down) continue;
      const hit = touchButtonAt(layout, pointer.x, pointer.y);
      if (hit) held.add(hit.action);
    }
    for (const button of layout) {
      const on = held.has(button.action);
      if (on) this.touchPressed.add(button.action);
      game.input.setTouch(button.action, on);
    }
  }

  /** The letterboxed world viewport in UI (CSS) pixels. */
  private viewport(game: Game): HudViewport {
    return {
      x: game.offsetX,
      y: game.offsetY,
      w: VIEW_W * game.scale,
      h: VIEW_H * game.scale,
      scale: game.scale,
    };
  }

  private handleHudPointer(game: Game): void {
    const pointer = game.input.pointer;
    if (!pointer.pressed) return;
    const icons = hudIconRects(this.viewport(game));
    const inside = (r: Rect): boolean =>
      pointer.x >= r.x && pointer.x <= r.x + r.w && pointer.y >= r.y && pointer.y <= r.y + r.h;
    if (inside(icons.sound)) {
      game.save.muted = !game.save.muted;
      game.audio.setMuted(game.save.muted);
      game.persist();
    } else if (inside(icons.pause)) {
      void import('./pause').then(({ PauseScene }) => game.push(new PauseScene(this)));
    }
  }

  update(dt: number, game: Game): void {
    this.game = game;
    if (this.pendingClear) {
      this.pendingClear = false;
      this.clearStage(game);
      return;
    }
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.particles.update(dt * 0.3);
      return;
    }
    this.timeSec += dt;
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);

    this.updateTouch(game);
    this.handleHudPointer(game);
    if (game.input.justPressed('pause')) {
      game.input.releaseAllTouch();
      void import('./pause').then(({ PauseScene }) => game.push(new PauseScene(this)));
      return;
    }
    if (this.updateBossBanter(dt, game)) return;

    const input = this.readInput(game);
    // Cracked walls stop being solid on the very frame a dash starts, so the
    // dash this step will take is evaluated before the solids are built.
    this.solids = playerSolids(this.entities, dashActive(this.p, input));
    const wasGround = this.p.onGround;
    const wasDashing = this.p.dashing;
    const wasJumping = this.p.jumping;
    const wasControlLock = this.p.controlLock;
    stepPlayer(this.p, input, { map: this.map, solids: this.solids }, dt);

    if (!wasGround && this.p.onGround) {
      this.particles.spawn('dust', this.p.x + this.p.w / 2, this.p.y + this.p.h, 6);
      this.playSfx('land');
    }
    if (!wasDashing && this.p.dashing) {
      this.particles.spawn('spark', this.p.x + this.p.w / 2, this.p.y + this.p.h / 2, 8);
      this.playSfx('dash');
    }
    // A wall jump made while still rising from an earlier jump leaves jumping
    // true, so its fresh control lock is the tell that a new jump started.
    if ((!wasJumping && this.p.jumping) || this.p.controlLock > wasControlLock) {
      this.playSfx('jump');
    }

    for (const entity of this.entities) {
      if (!entity.dead) entity.update(dt, this);
    }
    this.entities = this.entities.filter((e) => !e.dead);
    this.updateBoss(dt, game);

    this.checkCheckpoints();
    if (this.p.y > levelHeightPx(this.level) + 40) this.respawn();
    if (this.p.hp <= 0) this.respawn();

    this.particles.update(dt);
    this.renderer.update(this.p, dt);
    this.camera.follow(
      this.p.x + this.p.w / 2,
      this.p.y + this.p.h / 2,
      this.p.facing,
      dt,
      this.bounds(),
    );
    this.camera.update(dt);
  }

  private checkCheckpoints(): void {
    const next = this.level.checkpoints[this.checkpointIndex + 1];
    if (!next) return;
    if (this.p.x + this.p.w > next.tx * 16 + 8) {
      this.checkpointIndex++;
      this.toast = 'Checkpoint';
      this.toastTimer = 1.6;
      this.playSfx('checkpoint');
      this.particles.spawn('chime', next.tx * 16 + 8, next.ty * 16, 10);
    }
  }

  private respawn(): void {
    const point =
      this.checkpointIndex >= 0
        ? this.level.checkpoints[this.checkpointIndex]
        : this.level.playerStart;
    this.p = this.spawnPlayer(point.tx, point.ty);
    this.p.invuln = 1.4;
    this.particles.spawn('dust', this.p.x, this.p.y, 12);
    this.camera.snapTo(this.p.x - VIEW_W / 2, this.p.y - VIEW_H / 2, this.bounds());
    this.playSfx('hurt');
  }

  private clearStage(game: Game): void {
    const timeMs = this.timeSec * 1000;
    void import('./stageClear').then(({ StageClearScene }) => {
      game.replace(
        new StageClearScene(this.level, timeMs, [...this.stamps], this.letters, this.level.boss === true),
      );
    });
  }

  // --- Boss -------------------------------------------------------------

  /** Runs the arena banter. Returns true while the fight has not started yet. */
  private updateBossBanter(dt: number, game: Game): boolean {
    if (!this.banter) return false;
    const advance =
      game.input.justPressed('confirm') ||
      game.input.justPressed('jump') ||
      game.input.pointer.pressed;
    this.banter = stepBossBanter(this.banter, dt, advance);
    if (!banterComplete(this.banter)) return true;
    this.banter = undefined;
    this.boss?.begin();
    if (this.boss) this.phaseLabel = bossPhaseLabel(this.boss.state);
    this.phaseBanner = 2;
    this.shake(3, 0.4);
    return true;
  }

  private updateBoss(dt: number, game: Game): void {
    if (this.phaseBanner > 0) this.phaseBanner = Math.max(0, this.phaseBanner - dt);
    const boss = this.boss;
    if (!boss || this.level.boss !== true) return;

    for (const event of boss.drainEvents()) this.handleBossEvent(event, boss);
    if (boss.state.phase === 'intro') return;

    // A launched coal bomb reaching the furnace mouth is the only damage route.
    const furnace = boss.furnaceRect;
    for (const entity of this.entities) {
      if (!(entity instanceof CoalBomb) || entity.dead || !entity.launched) continue;
      if (!rectsOverlap(entity.rect, furnace)) continue;
      entity.dead = true;
      const before: BossPhase = boss.state.phase;
      if (!boss.hit(1)) continue;
      this.shake(4, 0.3);
      this.hitStop(0.07);
      this.playSfx('bossHit');
      this.particles.spawn('hit', furnace.x + furnace.w / 2, furnace.y + furnace.h / 2, 14);
      if (boss.state.phase !== before) {
        this.phaseLabel = bossPhaseLabel(boss.state);
        this.phaseBanner = 2.2;
        this.shake(6, 0.5);
      }
    }
    this.entities = this.entities.filter((e) => !e.dead);

    if (boss.defeated && this.bossClearTimer < 0) {
      this.bossClearTimer = 2.4;
      this.shake(8, 0.6);
      this.playSfx('victory');
    }
    if (this.bossClearTimer >= 0) {
      this.bossClearTimer -= dt;
      if (this.bossClearTimer <= 0) {
        this.bossClearTimer = Number.POSITIVE_INFINITY;
        this.finishBoss(game);
      }
    }
  }

  private handleBossEvent(event: BossEvent, boss: Conductor): void {
    switch (event.kind) {
      case 'steamVent': {
        const vents = this.entities.filter(
          (e): e is SteamVent => e instanceof SteamVent && !e.dead,
        );
        if (vents.length > 0) vents[event.slot % vents.length].trigger();
        break;
      }
      case 'drone': {
        const point = this.bossSpawnPoint(event.slot, 3, 158);
        this.entities.push(new Drone(point.x, point.y));
        break;
      }
      case 'coalBomb': {
        const furnace = boss.furnaceRect;
        this.entities.push(
          new CoalBomb(
            furnace.x + furnace.w / 2 - 7 + (event.slot - 1) * 22,
            furnace.y + furnace.h - 14,
            furnace.x + furnace.w / 2,
            furnace.y + furnace.h / 2,
          ),
        );
        break;
      }
      case 'phase':
      case 'defeated':
        break;
    }
  }

  private bossSpawnPoint(slot: number, slots: number, y: number): { x: number; y: number } {
    const margin = 56;
    const span = Math.max(0, levelWidthPx(this.level) - margin * 2);
    return { x: margin + (span * (slot + 0.5)) / slots, y };
  }

  private finishBoss(game: Game): void {
    game.save = recordStageClear(
      game.save,
      this.level.id,
      this.timeSec * 1000,
      [...this.stamps],
      this.letters,
    );
    game.persist();
    void import('./victory').then(({ VictoryScene }) => game.replace(new VictoryScene()));
  }

  // --- EntityHost -------------------------------------------------------

  isSolidAt(px: number, py: number): boolean {
    return solidAtRect(this.map, { x: px, y: py, w: 1, h: 1 }, this.solids);
  }

  spawnParticles(kind: ParticleKind, x: number, y: number, count = 6): void {
    this.particles.spawn(kind, x, y, count);
  }

  playSfx(name: string): void {
    this.game?.audio.playSfx(name as SfxName);
  }

  shake(amount: number, duration = 0.25): void {
    this.camera.shake(amount, duration);
  }

  hitStop(seconds: number): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, seconds);
  }

  refreshDash(): void {
    refreshDash(this.p);
  }

  hurtPlayer(fromX: number): void {
    if (hurtPlayer(this.p, fromX)) this.playSfx('hurt');
  }

  collectStamp(id: string): void {
    const match = /(\d+)$/.exec(id);
    let index = match ? Number(match[1]) - 1 : this.stamps.findIndex((s) => !s);
    if (index < 0 || index > 2) index = this.stamps.findIndex((s) => !s);
    if (index >= 0 && index < 3) this.stamps[index] = true;
    this.toast = 'Golden Stamp!';
    this.toastTimer = 1.6;
  }

  collectLetter(_id: string): void {
    this.letters++;
  }

  revealHiddenAt(x: number, y: number): void {
    for (const entity of this.entities) {
      if (entity instanceof Stamp && entity.hidden) {
        if (Math.hypot(entity.x + entity.w / 2 - x, entity.y + entity.h / 2 - y) < 56) {
          entity.reveal();
          this.particles.spawn('stamp', entity.x + entity.w / 2, entity.y + entity.h / 2, 8);
        }
      }
    }
  }

  reachGoal(): void {
    if (!this.pendingClear) this.pendingClear = true;
  }

  // --- Rendering --------------------------------------------------------

  renderWorld(g: CanvasRenderingContext2D, game: Game): void {
    this.drawBackdrop(g, game);
    const offset = this.camera.offset();
    g.save();
    g.translate(offset.x, offset.y);
    this.drawTiles(g);
    for (const entity of this.entities) {
      if (!entity.dead && this.camera.visible(entity.rect, 64)) entity.draw(g, this.camera);
    }
    this.renderer.drawDashTrail(g, this.p);
    this.renderer.draw(g, this.p);
    this.particles.draw(g);
    g.restore();

    // Warm haze overlay so the foreground reads over the watercolor art.
    const haze = g.createLinearGradient(0, 0, 0, VIEW_H);
    haze.addColorStop(0, 'rgba(255,214,150,0.10)');
    haze.addColorStop(1, 'rgba(43,29,46,0.10)');
    g.fillStyle = haze;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  private drawBackdrop(g: CanvasRenderingContext2D, game: Game): void {
    g.fillStyle = this.level.theme.sky;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    const img = game.assets.get(this.level.backdrop);
    if (!img) return;
    g.save();
    g.imageSmoothingEnabled = true;
    const scale = Math.max(VIEW_W / img.width, VIEW_H / img.height) * 1.2;
    const w = img.width * scale;
    const h = img.height * scale;
    const ox = Math.min(Math.max(0, w - VIEW_W), this.camera.x * 0.18);
    const oy = Math.min(Math.max(0, h - VIEW_H), this.camera.y * 0.1);
    g.drawImage(img, -ox, -oy, w, h);
    g.restore();
  }

  private drawTiles(g: CanvasRenderingContext2D): void {
    const ts = this.map.tileSize;
    const x0 = Math.max(0, Math.floor(this.camera.x / ts) - 1);
    const x1 = Math.min(this.map.width - 1, Math.ceil((this.camera.x + VIEW_W) / ts) + 1);
    const y0 = Math.max(0, Math.floor(this.camera.y / ts) - 1);
    const y1 = Math.min(this.map.height - 1, Math.ceil((this.camera.y + VIEW_H) / ts) + 1);
    for (let ty = y0; ty <= y1; ty++) {
      const row = this.map.rows[ty];
      for (let tx = x0; tx <= x1; tx++) {
        const ch = row[tx];
        if (ch === '.' || ch === undefined) continue;
        this.drawTile(g, ch, tx * ts, ty * ts, tx, ty);
      }
    }
  }

  private drawTile(
    g: CanvasRenderingContext2D,
    ch: string,
    x: number,
    y: number,
    tx: number,
    ty: number,
  ): void {
    const theme = this.level.theme;
    const solidAbove = this.map.rows[ty - 1]?.[tx] !== undefined && '#=TS'.includes(this.map.rows[ty - 1][tx]);
    const solidLeft = this.map.rows[ty]?.[tx - 1] !== undefined && '#=TS'.includes(this.map.rows[ty][tx - 1]);
    const solidRight = this.map.rows[ty]?.[tx + 1] !== undefined && '#=TS'.includes(this.map.rows[ty][tx + 1]);

    if (ch === '#') {
      g.fillStyle = theme.roof;
      g.fillRect(x, y, 16, 16);
      g.fillStyle = 'rgba(43,29,46,0.16)';
      for (let row = 0; row < 2; row++) {
        const yy = y + 7 + row * 7;
        for (let i = 0; i < 2; i++) {
          const xx = x + (row % 2 === 0 ? 2 : 7) + i * 9;
          g.beginPath();
          g.arc(xx, yy, 4.2, 0, Math.PI);
          g.fill();
        }
      }
      if (!solidAbove) {
        g.fillStyle = 'rgba(255,240,210,0.35)';
        g.fillRect(x, y, 16, 2);
      }
      g.strokeStyle = 'rgba(43,29,46,0.35)';
      g.lineWidth = 1;
      g.beginPath();
      if (!solidLeft) {
        g.moveTo(x + 0.5, y);
        g.lineTo(x + 0.5, y + 16);
      }
      if (!solidRight) {
        g.moveTo(x + 15.5, y);
        g.lineTo(x + 15.5, y + 16);
      }
      if (!solidAbove) {
        g.moveTo(x, y + 0.5);
        g.lineTo(x + 16, y + 0.5);
      }
      g.stroke();
    } else if (ch === 'T') {
      g.fillStyle = theme.timber;
      g.fillRect(x, y, 16, 16);
      g.fillStyle = 'rgba(43,29,46,0.22)';
      g.fillRect(x + 3, y, 1.5, 16);
      g.fillRect(x + 11, y, 1.5, 16);
      g.fillStyle = COLORS.brass;
      g.fillRect(x, y + 6, 16, 2);
      g.fillStyle = 'rgba(43,29,46,0.3)';
      g.fillRect(x, y + 15, 16, 1);
    } else if (ch === '=') {
      g.fillStyle = theme.timber;
      g.fillRect(x, y, 16, 16);
      g.fillStyle = 'rgba(255,240,210,0.28)';
      g.fillRect(x, y, 16, 3);
      g.fillStyle = 'rgba(43,29,46,0.3)';
      g.fillRect(x, y + 13, 16, 1);
    } else if (ch === 'S') {
      g.fillStyle = theme.stone;
      g.fillRect(x, y, 16, 16);
      g.strokeStyle = 'rgba(43,29,46,0.3)';
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, 15, 7);
      g.strokeRect(x + 0.5, y + 8.5, 7, 7);
      g.strokeRect(x + 8.5, y + 8.5, 7, 7);
    } else if (ch === 'B') {
      g.fillStyle = COLORS.brass;
      g.fillRect(x, y, 16, 16);
    } else if (ch === 'A') {
      // Aqueduct arch motif: a stone span with piers, drawn as a background
      // opening so a row of them reads as a colonnade.
      g.strokeStyle = theme.stone;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x + 8, y + 16, 7, Math.PI, 0);
      g.stroke();
      g.strokeStyle = 'rgba(43,29,46,0.32)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x + 1.5, y + 16);
      g.lineTo(x + 1.5, y + 9);
      g.moveTo(x + 14.5, y + 16);
      g.lineTo(x + 14.5, y + 9);
      g.stroke();
    } else if (ch === 'W') {
      // Windmill decoration: a small tower with blades that keep turning.
      g.fillStyle = theme.timber;
      g.fillRect(x + 6, y + 8, 4, 8);
      g.fillStyle = theme.roof;
      g.beginPath();
      g.moveTo(x + 4, y + 8);
      g.lineTo(x + 8, y + 3);
      g.lineTo(x + 12, y + 8);
      g.closePath();
      g.fill();
      g.save();
      g.translate(x + 8, y + 7);
      g.rotate(this.timeSec * 1.4);
      g.fillStyle = theme.accent;
      g.strokeStyle = COLORS.ink;
      g.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(9, -2.5);
        g.lineTo(9, 2.5);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.restore();
    } else if (ch === 'C') {
      // Belltower clock face; its hands turn with the stage clock.
      const cx = x + 8;
      const cy = y + 8;
      g.beginPath();
      g.arc(cx, cy, 7, 0, Math.PI * 2);
      g.fillStyle = theme.stone;
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = COLORS.ink;
      g.stroke();
      const minute = this.timeSec * 0.7;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(minute) * 4.5, cy + Math.sin(minute) * 4.5);
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(minute / 12) * 3, cy + Math.sin(minute / 12) * 3);
      g.stroke();
      g.fillStyle = theme.accent;
      g.fillRect(cx - 0.5, cy - 0.5, 1, 1);
    } else if (ch === 'G') {
      gear(g, x + 8, y + 8, 7, 9, this.timeSec * 0.7, theme.accent);
    }
  }

  renderUI(g: CanvasRenderingContext2D, game: Game): void {
    const view = this.viewport(game);
    drawHud(
      g,
      {
        hp: this.p.hp,
        maxHp: CONSTANTS.maxHp,
        stamps: this.stamps,
        letters: this.letters,
        dashReady: dashReady(this.p),
        timeMs: this.timeSec * 1000,
        muted: game.save.muted,
        portrait: game.assets.get('kitsune-portrait.jpg'),
      },
      view,
    );
    if (this.level.boss && this.boss && this.boss.state.phase !== 'intro') {
      drawBossBar(g, this.boss.state, game.assets.get('conductor-portrait.jpg'), view);
    }
    if (this.banter) {
      drawBossBanter(g, this.banter, (name) => game.assets.get(name), game.width, game.height);
    }
    if (this.phaseBanner > 0) {
      drawPhaseBanner(g, this.phaseLabel, this.phaseBanner, game.width);
    }
    if (game.input.touchMode) {
      drawTouchControls(g, touchLayout(game.width, game.height), this.touchPressed);
    }
    if (this.toastTimer > 0) {
      g.font = uiFont(12, 'bold');
      const w = Math.max(120, g.measureText(this.toast).width + 28);
      drawPanel(g, Math.round((game.width - w) / 2), 52, w, 28);
      g.fillStyle = COLORS.ink;
      g.textAlign = 'center';
      g.fillText(this.toast, game.width / 2, 71);
      g.textAlign = 'left';
    }
  }
}
