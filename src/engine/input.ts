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
  /** One state per active pointer: touch players hold several at once. */
  private pointerMap = new Map<number, PointerState>();
  /**
   * Mouse and pen pointers stay in the map after release: a hovering mouse has
   * down === false almost all the time, and endFrame() would otherwise drop it
   * every frame, leaving input.pointer at the idle origin. Touch pointers are
   * removed once lifted.
   */
  private persistentPointers = new Set<number>();
  private readonly idlePointer: PointerState = {
    x: 0,
    y: 0,
    down: false,
    pressed: false,
    released: false,
  };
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

    const toLocal = (e: PointerEvent): { x: number; y: number } => {
      const rect = this.target.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.target.clientWidth,
        y: ((e.clientY - rect.top) / rect.height) * this.target.clientHeight,
      };
    };
    const add = (name: string, fn: (e: PointerEvent) => void) => {
      this.target.addEventListener(name, fn as EventListener);
      this.pointerHandlers.push([name, fn]);
    };
    add('pointerdown', (e) => {
      const pos = toLocal(e);
      const state = this.pointerMap.get(e.pointerId) ?? {
        x: pos.x,
        y: pos.y,
        down: false,
        pressed: false,
        released: false,
      };
      state.x = pos.x;
      state.y = pos.y;
      state.down = true;
      state.pressed = true;
      this.pointerMap.set(e.pointerId, state);
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        this.persistentPointers.add(e.pointerId);
      }
      this.target.setPointerCapture?.(e.pointerId);
    });
    add('pointermove', (e) => {
      const pos = toLocal(e);
      let state = this.pointerMap.get(e.pointerId);
      if (!state) {
        // A mouse moves before it is ever pressed; create its hover state so
        // menu buttons can light up without a click. Touch moves only come
        // from a pointer that went down first, so anything else is ignored.
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        state = { x: pos.x, y: pos.y, down: false, pressed: false, released: false };
        this.pointerMap.set(e.pointerId, state);
        this.persistentPointers.add(e.pointerId);
      }
      state.x = pos.x;
      state.y = pos.y;
    });
    add('pointerup', (e) => {
      const state = this.pointerMap.get(e.pointerId);
      if (!state) return;
      const pos = toLocal(e);
      state.x = pos.x;
      state.y = pos.y;
      state.down = false;
      state.released = true;
    });
    add('pointercancel', (e) => {
      const state = this.pointerMap.get(e.pointerId);
      if (!state) return;
      state.down = false;
      state.released = true;
    });
  }

  /** The newest pointer, for the single-pointer menus. */
  get pointer(): PointerState {
    let newest: PointerState | undefined;
    for (const state of this.pointerMap.values()) newest = state;
    return newest ?? this.idlePointer;
  }

  /** Every pointer seen this frame, so touch can hold several buttons. */
  pointers(): PointerState[] {
    return [...this.pointerMap.values()];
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

  /** Clear one-frame edges. Called once per fixed step. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    for (const [id, state] of this.pointerMap) {
      state.pressed = false;
      state.released = false;
      if (!state.down && !this.persistentPointers.has(id)) this.pointerMap.delete(id);
    }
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
