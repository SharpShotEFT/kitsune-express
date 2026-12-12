import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Input } from '../src/engine/input';

/**
 * Input only needs the canvas event API and its size: a small fake stands in
 * for the DOM so pointer bookkeeping can be tested without a browser.
 */
class FakeCanvas {
  clientWidth = 1280;
  clientHeight = 720;
  private listeners = new Map<string, Array<(e: unknown) => void>>();

  addEventListener(name: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(name) ?? [];
    list.push(fn);
    this.listeners.set(name, list);
  }

  removeEventListener(name: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(name) ?? [];
    this.listeners.set(
      name,
      list.filter((entry) => entry !== fn),
    );
  }

  getBoundingClientRect(): { left: number; top: number; width: number; height: number } {
    return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight };
  }

  setPointerCapture(): void {}

  emit(name: string, event: Record<string, unknown>): void {
    for (const fn of this.listeners.get(name) ?? []) fn(event);
  }
}

const asCanvas = (canvas: FakeCanvas): HTMLCanvasElement => canvas as unknown as HTMLCanvasElement;

describe('pointer hover', () => {
  let originalWindow: unknown;

  beforeEach(() => {
    originalWindow = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).window = {
      addEventListener: () => {},
      removeEventListener: () => {},
    };
  });

  afterEach(() => {
    if (originalWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = originalWindow;
  });

  it('keeps a mouse pointer that is only hovering', () => {
    const canvas = new FakeCanvas();
    const input = new Input(asCanvas(canvas), { forceTouch: true });

    canvas.emit('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 300, clientY: 200 });
    input.endFrame();

    expect(input.pointer.x).toBe(300);
    expect(input.pointer.y).toBe(200);
    expect(input.pointer.down).toBe(false);
    input.dispose();
  });

  it('drops a touch pointer once it is lifted', () => {
    const canvas = new FakeCanvas();
    const input = new Input(asCanvas(canvas), { forceTouch: true });

    canvas.emit('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 10, clientY: 10 });
    expect(input.pointer.down).toBe(true);
    canvas.emit('pointerup', { pointerId: 2, pointerType: 'touch', clientX: 10, clientY: 10 });
    input.endFrame();

    expect(input.pointers()).toHaveLength(0);
    input.dispose();
  });
});
