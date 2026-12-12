import { describe, expect, it } from 'vitest';
import {
  isSolidAt,
  moveAndCollide,
  overlappingSolids,
  rectContains,
  rectsOverlap,
  solidAtRect,
  tileAt,
  type Body,
} from '../src/engine/collision';
import { makeMap } from './helpers';

const map = makeMap(20, 12, 10);

function body(over: Partial<Body> = {}): Body {
  return { x: 32, y: 100, w: 10, h: 14, vx: 0, vy: 0, ...over };
}

describe('AABB helpers', () => {
  it('detects overlap and separation', () => {
    expect(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBe(false);
  });

  it('checks containment', () => {
    expect(rectContains({ x: 0, y: 0, w: 10, h: 10 }, { x: 2, y: 2, w: 3, h: 3 })).toBe(true);
    expect(rectContains({ x: 0, y: 0, w: 10, h: 10 }, { x: 8, y: 8, w: 3, h: 3 })).toBe(false);
  });
});

describe('tile queries', () => {
  it('reads tiles and treats out-of-bounds as empty', () => {
    expect(tileAt(map, 0, 10)).toBe('#');
    expect(tileAt(map, 0, 0)).toBe('.');
    expect(tileAt(map, -1, 0)).toBe('.');
    expect(isSolidAt(map, 0, 10)).toBe(true);
    expect(isSolidAt(map, 0, 0)).toBe(false);
  });

  it('finds solid tiles under a rectangle', () => {
    expect(solidAtRect(map, { x: 0, y: 155, w: 10, h: 10 })).toBe(true);
    expect(solidAtRect(map, { x: 0, y: 0, w: 10, h: 10 })).toBe(false);
    expect(solidAtRect(map, { x: 0, y: 0, w: 10, h: 10 }, [{ x: 2, y: 2, w: 4, h: 4 }])).toBe(true);
  });
});

describe('moveAndCollide', () => {
  it('lands on the ground and reports it', () => {
    const b = body({ y: 100 });
    const result = moveAndCollide(b, 0, 100, map);
    expect(result.onGround).toBe(true);
    expect(result.hitY).toBe(true);
    expect(b.y + b.h).toBeCloseTo(160, 5);
  });

  it('stops at a wall when moving right', () => {
    const walled = makeMap(20, 12, 10, (tx, ty, base) => (tx === 5 && ty < 10 ? '#' : base));
    const b = body({ x: 60, y: 100 });
    const result = moveAndCollide(b, 40, 0, walled);
    expect(result.hitX).toBe(true);
    expect(b.x + b.w).toBeCloseTo(80, 5);
  });

  it('bumps its head on a ceiling', () => {
    const ceiling = makeMap(20, 12, 10, (tx, ty, base) => (ty === 4 && tx >= 2 && tx <= 4 ? '#' : base));
    const b = body({ x: 32, y: 100 });
    const result = moveAndCollide(b, 0, -60, ceiling);
    expect(result.hitCeiling).toBe(true);
    expect(b.y).toBeCloseTo(5 * 16, 5);
  });

  it('resolves against solid entity rectangles', () => {
    const b = body({ x: 32, y: 100 });
    const result = moveAndCollide(b, 0, 25, map, [{ x: 20, y: 130, w: 40, h: 10 }]);
    expect(result.onGround).toBe(true);
    expect(b.y + b.h).toBeCloseTo(130, 5);
  });

  it('lists every overlapped solid', () => {
    const found = overlappingSolids({ x: 20, y: 155, w: 8, h: 8 }, map);
    expect(found.length).toBeGreaterThan(0);
  });
});
