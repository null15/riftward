import type { MapDef } from './types';

/** Lookup structures built once from a MapDef. */
export interface MapRuntime {
  def: MapDef;
  /** Centres of the path cells, in order. Neighbouring points are exactly 1 cell apart. */
  points: ReadonlyArray<{ x: number; y: number }>;
  /** Path length in cells from the first to the last cell centre. */
  length: number;
  pathTiles: ReadonlySet<number>;
  /** Cells heroes may stand on: the map's `spots`, or every cell touching the path if it lists none. */
  buildTiles: ReadonlySet<number>;
}

export function tileKey(def: MapDef, col: number, row: number): number {
  return row * def.cols + col;
}

export function buildMap(def: MapDef): MapRuntime {
  if (def.path.length < 2) throw new Error(`map ${def.id}: path needs at least 2 cells`);
  const pathTiles = new Set<number>();
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < def.path.length; i++) {
    const [col, row] = def.path[i]!;
    if (col < 0 || row < 0 || col >= def.cols || row >= def.rows) {
      throw new Error(`map ${def.id}: path cell ${col},${row} is outside the grid`);
    }
    if (i > 0) {
      const [pc, pr] = def.path[i - 1]!;
      if (Math.abs(pc - col) + Math.abs(pr - row) !== 1) {
        throw new Error(`map ${def.id}: path cells ${pc},${pr} and ${col},${row} are not neighbours`);
      }
    }
    pathTiles.add(tileKey(def, col, row));
    points.push({ x: col + 0.5, y: row + 0.5 });
  }
  const buildTiles = new Set<number>();
  for (const [col, row] of def.spots ?? []) {
    if (col < 0 || row < 0 || col >= def.cols || row >= def.rows) {
      throw new Error(`map ${def.id}: hero spot ${col},${row} is outside the grid`);
    }
    const key = tileKey(def, col, row);
    if (pathTiles.has(key)) throw new Error(`map ${def.id}: hero spot ${col},${row} is on the path`);
    if (buildTiles.has(key)) throw new Error(`map ${def.id}: hero spot ${col},${row} is listed twice`);
    buildTiles.add(key);
  }
  for (const [col, row] of def.spots ? [] : def.path) {
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || r < 0 || c >= def.cols || r >= def.rows) continue;
        const key = tileKey(def, c, r);
        if (!pathTiles.has(key)) buildTiles.add(key);
      }
    }
  }
  return { def, points, length: points.length - 1, pathTiles, buildTiles };
}

/** World position at a distance along the path. Writes into `out` and returns it. */
export function pointAt(map: MapRuntime, dist: number, out: { x: number; y: number }): { x: number; y: number } {
  const d = Math.min(Math.max(dist, 0), map.length);
  const i = Math.min(Math.floor(d), map.length - 1);
  const f = d - i;
  const a = map.points[i]!;
  const b = map.points[i + 1]!;
  out.x = a.x + (b.x - a.x) * f;
  out.y = a.y + (b.y - a.y) * f;
  return out;
}
