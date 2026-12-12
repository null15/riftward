import type { MapDef } from './types';

/** Lookup structures built once from a MapDef. */
export interface MapRuntime {
  def: MapDef;
  /** The line enemies walk: the middle of each road square, in order. Neighbouring points are exactly 1 cell apart. */
  points: ReadonlyArray<{ x: number; y: number }>;
  /** Path length in cells from the first to the last point. */
  length: number;
  /** Every cell of the road. */
  pathTiles: ReadonlySet<number>;
  /** Cells heroes may stand on: the map's build areas without the road, or every cell touching the road if it lists none. */
  buildTiles: ReadonlySet<number>;
  /** Cells under a building. Nothing stands or walks there. */
  buildingTiles: ReadonlySet<number>;
  /** The Builder's start cell, as a tile key. */
  builderStart: number;
}

export function tileKey(def: MapDef, col: number, row: number): number {
  return row * def.cols + col;
}

export function buildMap(def: MapDef): MapRuntime {
  if (def.path.length < 2) throw new Error(`map ${def.id}: path needs at least 2 cells`);
  const width = def.pathWidth ?? 1;
  if (!Number.isInteger(width) || width < 1) throw new Error(`map ${def.id}: path width must be a whole number of cells`);
  const inside = (col: number, row: number): boolean => col >= 0 && row >= 0 && col < def.cols && row < def.rows;
  const pathTiles = new Set<number>();
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < def.path.length; i++) {
    const [col, row] = def.path[i]!;
    if (!inside(col, row) || !inside(col + width - 1, row + width - 1)) {
      throw new Error(`map ${def.id}: path cell ${col},${row} is outside the grid`);
    }
    if (i > 0) {
      const [pc, pr] = def.path[i - 1]!;
      if (Math.abs(pc - col) + Math.abs(pr - row) !== 1) {
        throw new Error(`map ${def.id}: path cells ${pc},${pr} and ${col},${row} are not neighbours`);
      }
    }
    for (let dc = 0; dc < width; dc++) {
      for (let dr = 0; dr < width; dr++) pathTiles.add(tileKey(def, col + dc, row + dr));
    }
    points.push({ x: col + width / 2, y: row + width / 2 });
  }
  const buildTiles = new Set<number>();
  if (def.buildAreas) {
    for (const [col, row, lastCol, lastRow] of def.buildAreas) {
      if (!inside(col, row) || !inside(lastCol, lastRow) || lastCol < col || lastRow < row) {
        throw new Error(`map ${def.id}: build area ${col},${row} to ${lastCol},${lastRow} is outside the grid`);
      }
      for (let c = col; c <= lastCol; c++) {
        for (let r = row; r <= lastRow; r++) {
          const key = tileKey(def, c, r);
          if (!pathTiles.has(key)) buildTiles.add(key);
        }
      }
    }
  } else {
    for (const tile of pathTiles) {
      const col = tile % def.cols;
      const row = Math.floor(tile / def.cols);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (!inside(col + dc, row + dr)) continue;
          const key = tileKey(def, col + dc, row + dr);
          if (!pathTiles.has(key)) buildTiles.add(key);
        }
      }
    }
  }
  // Buildings stand on their own ground: never on the road, a build area or each other.
  const taken = new Set<number>();
  for (const b of def.buildings ?? []) {
    for (let c = b.col; c < b.col + b.cols; c++) {
      for (let r = b.row; r < b.row + b.rows; r++) {
        const key = tileKey(def, c, r);
        if (!inside(c, r)) throw new Error(`map ${def.id}: building ${b.id} is outside the grid`);
        if (pathTiles.has(key) || buildTiles.has(key) || taken.has(key)) {
          throw new Error(`map ${def.id}: building ${b.id} covers cell ${c},${r}, which is road, lawn or another building`);
        }
        taken.add(key);
      }
    }
  }
  let builderStart = -1;
  if (def.builder) {
    const [col, row] = def.builder;
    if (!inside(col, row)) throw new Error(`map ${def.id}: the Builder starts outside the grid`);
    builderStart = tileKey(def, col, row);
    if (pathTiles.has(builderStart) || taken.has(builderStart)) throw new Error(`map ${def.id}: the Builder starts on the road or a building`);
  } else {
    for (let key = 0; key < def.cols * def.rows && builderStart < 0; key++) if (!pathTiles.has(key) && !taken.has(key)) builderStart = key;
  }
  return { def, points, length: points.length - 1, pathTiles, buildTiles, buildingTiles: taken, builderStart };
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
