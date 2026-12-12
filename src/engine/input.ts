/**
 * Action-based input for keyboard, mouse and touch. Scenes ask for logical
 * actions (left, jump, dash...) instead of raw keys.
 */

export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'dash' | 'pause' | 'confirm' | 'back';

const KEY_MAP: Record<string, Action[]> = {
  ArrowLeft: ['left'],
  KeyA: ['left'],
  ArrowRight: ['right'],
  KeyD: ['right'],
  ArrowUp: ['up', 'jump'],
  KeyW: ['up', 'jump'],
  ArrowDown: ['down'],
  KeyS: ['down'],
  Space: ['jump', 'confirm'],
  KeyZ: ['jump'],
  ShiftLeft: ['dash'],
  ShiftRight: ['dash'],
  KeyX: ['dash'],
  KeyJ: ['dash'],
  KeyK: ['dash'],
  KeyP: ['pause'],
  Escape: ['pause', 'back'],
  Enter: ['confirm'],
};

export interface PointerState {
  x: number;
  y: number;
  down: boolean;
  pressed: boolean;
  released: boolean;
}

export interface InputOptions {
  forceTouch?: boolean;
}

export class Input {
  private down = new Set<Action>();
  private pressed = new Set<Action>();
  private released = new Set<Action>();
  private touchDown = new Set<Action>();
  readonly touchMode: boolean;
  readonly pointer: PointerState = { x: 0, y: 0, down: false, pressed: false, released: false };
  private keyHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private pointerHandlers: Array<[string, (e: PointerEvent) => void]> = [];

  constructor(
    private target: HTMLCanvasElement,
    opts: InputOptions = {},
  ) {
    this.touchMode =
      opts.forceTouch === true ||
      (typeof window !== 'undefined' &&
        ('ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0));

    this.keyHandler = (e) => {
      const actions = KEY_MAP[e.code];
      if (!actions) return;
      if (e.repeat) {
        if (actions.some((a) => a === 'jump' || a === 'dash')) e.preventDefault();
        return;
      }
      e.preventDefault();
      for (const action of actions) {
        if (!this.down.has(action)) this.pressed.add(action);
        this.down.add(action);
      }
    };
    this.keyUpHandler = (e) => {
      const actions = KEY_MAP[e.code];
      if (!actions) return;
      for (const action of actions) {
        if (this.down.has(action)) this.released.add(action);
        this.down.delete(action);
      }
    };
    window.addEventListener('keydown', this.keyHandler);
    window.addEventListener('keyup', this.keyUpHandler);

    const toLocal = (e: PointerEvent) => {
      const rect = this.target.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * this.target.clientWidth;
      this.pointer.y = ((e.clientY - rect.top) / rect.height) * this.target.clientHeight;
    };
    const add = (name: string, fn: (e: PointerEvent) => void) => {
      this.target.addEventListener(name, fn as EventListener);
      this.pointerHandlers.push([name, fn]);
    };
    add('pointerdown', (e) => {
      toLocal(e);
      this.pointer.down = true;
      this.pointer.pressed = true;
      this.target.setPointerCapture?.(e.pointerId);
    });
    add('pointermove', (e) => toLocal(e));
    add('pointerup', (e) => {
      toLocal(e);
      this.pointer.down = false;
      this.pointer.released = true;
    });
    add('pointercancel', () => {
      this.pointer.down = false;
      this.pointer.released = true;
    });
  }

  isDown(action: Action): boolean {
    return this.down.has(action) || this.touchDown.has(action);
  }

  justPressed(action: Action): boolean {
    return this.pressed.has(action);
  }

  justReleased(action: Action): boolean {
    return this.released.has(action);
  }

  setTouch(action: Action, down: boolean): void {
    if (down) {
      if (!this.touchDown.has(action)) this.pressed.add(action);
      this.touchDown.add(action);
    } else {
      if (this.touchDown.has(action)) this.released.add(action);
      this.touchDown.delete(action);
    }
  }

  releaseAllTouch(): void {
    for (const action of [...this.touchDown]) this.setTouch(action, false);
  }

  /** Clear one-frame edges. Called once per rendered frame. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    this.pointer.pressed = false;
    this.pointer.released = false;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.keyHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    for (const [name, fn] of this.pointerHandlers) {
      this.target.removeEventListener(name, fn as EventListener);
    }
    this.pointerHandlers = [];
  }
}
