/**
 * Pure AABB and tile collision helpers. Nothing here touches the DOM, so the
 * same code runs in the game loop and in unit tests.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Body extends Rect {
  vx: number;
  vy: number;
}

export interface TileMap {
  width: number;
  height: number;
  tileSize: number;
  /** One row per tile row; every row has `width` characters. */
  rows: string[];
}

/** Tile characters that block movement. */
export const SOLID_TILES = new Set(['#', '=', 'T', 'S', 'B']);

export const isSolidChar = (ch: string): boolean => SOLID_TILES.has(ch);

export function tileAt(map: TileMap, tx: number, ty: number): string {
  if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return '.';
  return map.rows[ty]?.[tx] ?? '.';
}

export function isSolidAt(map: TileMap, tx: number, ty: number): boolean {
  return isSolidChar(tileAt(map, tx, ty));
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function rectContains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

/** True when any solid tile overlaps the rectangle. */
export function solidAtRect(map: TileMap, rect: Rect, solids: readonly Rect[] = []): boolean {
  const ts = map.tileSize;
  const x0 = Math.floor(rect.x / ts);
  const x1 = Math.floor((rect.x + rect.w - 0.001) / ts);
  const y0 = Math.floor(rect.y / ts);
  const y1 = Math.floor((rect.y + rect.h - 0.001) / ts);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (isSolidAt(map, tx, ty)) return true;
    }
  }
  for (const s of solids) {
    if (rectsOverlap(rect, s)) return true;
  }
  return false;
}

export interface CollisionResult {
  hitX: boolean;
  hitY: boolean;
  onGround: boolean;
  hitCeiling: boolean;
}

/**
 * Move a body by (dx, dy), resolving it against solid tiles and optional solid
 * rectangles. The body's position is updated in place. Resolution is axis
 * separated, which is stable for platformers with small fixed steps.
 */
export function moveAndCollide(
  body: Body,
  dx: number,
  dy: number,
  map: TileMap,
  solids: readonly Rect[] = [],
): CollisionResult {
  const result: CollisionResult = { hitX: false, hitY: false, onGround: false, hitCeiling: false };

  if (dx !== 0) {
    const oldX = body.x;
    body.x += dx;
    // Sweep the whole path, so a fast step cannot tunnel through a wall.
    const swept: Rect = {
      x: Math.min(oldX, body.x),
      y: body.y,
      w: Math.abs(dx) + body.w,
      h: body.h,
    };
    const candidates = overlappingSolids(swept, map, solids).filter(
      (r) => r.y < body.y + body.h - 0.001 && r.y + r.h > body.y + 0.001,
    );
    if (dx > 0) {
      const edges = candidates.map((r) => r.x).filter((edge) => edge >= oldX + body.w - 0.001);
      if (edges.length > 0) {
        body.x = Math.min(...edges) - body.w;
        result.hitX = true;
      }
    } else {
      const edges = candidates
        .map((r) => r.x + r.w)
        .filter((edge) => edge <= oldX + 0.001);
      if (edges.length > 0) {
        body.x = Math.max(...edges);
        result.hitX = true;
      }
    }
  }

  if (dy !== 0) {
    const oldY = body.y;
    body.y += dy;
    const swept: Rect = {
      x: body.x,
      y: Math.min(oldY, body.y),
      w: body.w,
      h: Math.abs(dy) + body.h,
    };
    const candidates = overlappingSolids(swept, map, solids).filter(
      (r) => r.x < body.x + body.w - 0.001 && r.x + r.w > body.x + 0.001,
    );
    if (dy > 0) {
      const edges = candidates.map((r) => r.y).filter((edge) => edge >= oldY + body.h - 0.001);
      if (edges.length > 0) {
        body.y = Math.min(...edges) - body.h;
        result.hitY = true;
        result.onGround = true;
      }
    } else {
      const edges = candidates
        .map((r) => r.y + r.h)
        .filter((edge) => edge <= oldY + 0.001);
      if (edges.length > 0) {
        body.y = Math.max(...edges);
        result.hitY = true;
        result.hitCeiling = true;
      }
    }
  }

  return result;
}

/** Every solid tile and rectangle currently overlapped by the body. */
export function overlappingSolids(body: Rect, map: TileMap, solids: readonly Rect[] = []): Rect[] {
  const ts = map.tileSize;
  const found: Rect[] = [];
  const x0 = Math.floor(body.x / ts);
  const x1 = Math.floor((body.x + body.w - 0.001) / ts);
  const y0 = Math.floor(body.y / ts);
  const y1 = Math.floor((body.y + body.h - 0.001) / ts);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (isSolidAt(map, tx, ty)) found.push({ x: tx * ts, y: ty * ts, w: ts, h: ts });
    }
  }
  for (const s of solids) {
    if (rectsOverlap(body, s)) found.push(s);
  }
  return found;
}

/** True when the body has solid ground directly beneath it. */
export function groundedAt(body: Rect, map: TileMap, solids: readonly Rect[] = []): boolean {
  return solidAtRect(map, { x: body.x, y: body.y + body.h + 1, w: body.w, h: 1 }, solids);
}

/** True when a wall touches the body's left (dir -1) or right (dir 1) side. */
export function wallAt(body: Rect, dir: -1 | 1, map: TileMap, solids: readonly Rect[] = []): boolean {
  const x = dir === 1 ? body.x + body.w + 1 : body.x - 2;
  return solidAtRect(map, { x, y: body.y + 2, w: 1, h: body.h - 4 }, solids);
}
