import type { MapDef } from '../sim/types';

/** Path cells from [col, row] to [col, row] along one row or one column, both ends included. */
function line(from: readonly [number, number], to: readonly [number, number]): [number, number][] {
  const cells: [number, number][] = [];
  const dc = Math.sign(to[0] - from[0]);
  const dr = Math.sign(to[1] - from[1]);
  let [c, r] = from;
  cells.push([c, r]);
  while (c !== to[0] || r !== to[1]) {
    c += dc;
    r += dr;
    cells.push([c, r]);
  }
  return cells;
}

/**
 * The jam map. Enemies enter at the rift (top left) and walk an S to the
 * citadel core (bottom right). Same layout as docs/mockups.
 */
export const CROSSROADS: MapDef = {
  id: 'crossroads',
  cols: 15,
  rows: 11,
  path: [
    ...line([0, 2], [11, 2]),
    ...line([11, 3], [11, 5]),
    ...line([10, 5], [3, 5]),
    ...line([3, 6], [3, 8]),
    ...line([4, 8], [14, 8]),
  ],
};
