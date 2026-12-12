/**
 * Procedural Web Audio: short synthesized SFX and a looping chiptune-orchestral
 * chime track per stage. No audio files are shipped. Muted by default; the
 * setting is persisted by the save profile.
 */

export type SfxName =
  | 'jump'
  | 'dash'
  | 'stomp'
  | 'bounce'
  | 'collect'
  | 'stamp'
  | 'hurt'
  | 'bossHit'
  | 'victory'
  | 'chime'
  | 'land'
  | 'checkpoint'
  | 'select'
  | 'pause';

export type MusicTrack =
  | 'title'
  | 'worldMap'
  | 'stage1'
  | 'stage2'
  | 'stage3'
  | 'boss'
  | 'clear'
  | 'victory';

const midi = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

/** A gentle pentatonic chime motif, transposed per track. */
const TRACK_ROOT: Record<MusicTrack, number> = {
  title: 62,
  worldMap: 64,
  stage1: 67,
  stage2: 65,
  stage3: 62,
  boss: 57,
  clear: 69,
  victory: 72,
};

const MOTIF = [0, 4, 7, 12, 7, 4, 2, 9, 12, 7, 4, 0, -3, 0, 4, 7];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private mutedState: boolean;
  private track: MusicTrack | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private step = 0;

  constructor(muted = true) {
    this.mutedState = muted;
  }

  get muted(): boolean {
    return this.mutedState;
  }

  setMuted(muted: boolean): void {
    this.mutedState = muted;
    if (!muted) this.ensure();
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
    }
  }

  /** Lazily create the context; browsers require a user gesture first. */
  ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.mutedState ? 0 : 0.8;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    slideTo?: number,
    delay = 0,
  ): void {
    const ctx = this.ensure();
    if (!ctx || !this.sfxGain) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playSfx(name: SfxName): void {
    if (this.mutedState) return;
    switch (name) {
      case 'jump':
        this.tone(330, 0.16, 'square', 0.18, 660);
        break;
      case 'dash':
        this.tone(520, 0.18, 'sawtooth', 0.14, 160);
        break;
      case 'stomp':
        this.tone(180, 0.12, 'square', 0.22, 90);
        this.tone(360, 0.1, 'triangle', 0.12, 180, 0.02);
        break;
      case 'bounce':
        this.tone(290, 0.2, 'triangle', 0.2, 720);
        break;
      case 'collect':
        this.tone(880, 0.1, 'triangle', 0.16);
        this.tone(1320, 0.16, 'triangle', 0.14, undefined, 0.07);
        break;
      case 'stamp':
        this.tone(660, 0.12, 'square', 0.16);
        this.tone(990, 0.12, 'square', 0.14, undefined, 0.08);
        this.tone(1320, 0.24, 'triangle', 0.15, undefined, 0.16);
        break;
      case 'hurt':
        this.tone(240, 0.24, 'sawtooth', 0.18, 90);
        break;
      case 'bossHit':
        this.tone(120, 0.3, 'square', 0.24, 60);
        this.tone(320, 0.22, 'sawtooth', 0.14, 120, 0.03);
        break;
      case 'victory':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.16, undefined, i * 0.14));
        break;
      case 'chime':
        this.tone(1046, 0.3, 'triangle', 0.12);
        this.tone(1568, 0.3, 'triangle', 0.08, undefined, 0.06);
        break;
      case 'land':
        this.tone(140, 0.08, 'triangle', 0.12, 90);
        break;
      case 'checkpoint':
        this.tone(523, 0.18, 'triangle', 0.16);
        this.tone(784, 0.28, 'triangle', 0.14, undefined, 0.12);
        break;
      case 'select':
        this.tone(660, 0.06, 'square', 0.1);
        break;
      case 'pause':
        this.tone(440, 0.1, 'triangle', 0.12, 330);
        break;
    }
  }

  playMusic(track: MusicTrack): void {
    if (this.track === track) return;
    this.stopMusic();
    this.track = track;
    this.step = 0;
    this.nextNoteTime = 0;
    // No AudioContext is created here: it starts on the first user gesture,
    // so browsers never warn about autoplay.
    this.timer = setInterval(() => this.scheduleMusic(), 60);
  }

  stopMusic(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.track = null;
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || !this.track || this.mutedState) return;
    if (this.nextNoteTime === 0 || this.nextNoteTime < ctx.currentTime - 1) {
      this.nextNoteTime = ctx.currentTime + 0.05;
    }
    const beat = 0.22;
    while (this.nextNoteTime < ctx.currentTime + 0.3) {
      const root = TRACK_ROOT[this.track];
      const degree = MOTIF[this.step % MOTIF.length];
      const freq = midi(root + degree);
      const t0 = this.nextNoteTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = this.step % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + beat * 0.95);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t0);
      osc.stop(t0 + beat);
      if (this.step % 8 === 0) {
        const bass = ctx.createOscillator();
        const bassGain = ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.value = midi(root - 24);
        bassGain.gain.setValueAtTime(0.0001, t0);
        bassGain.gain.exponentialRampToValueAtTime(0.1, t0 + 0.04);
        bassGain.gain.exponentialRampToValueAtTime(0.0001, t0 + beat * 3.5);
        bass.connect(bassGain);
        bassGain.connect(this.musicGain);
        bass.start(t0);
        bass.stop(t0 + beat * 4);
      }
      this.nextNoteTime += beat;
      this.step++;
    }
  }
}
