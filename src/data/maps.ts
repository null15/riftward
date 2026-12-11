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
 * The jam map, 40 x 28 cells, larger than one screen. Enemies enter at the rift
 * on the west edge and wind through nine turns to the citadel core in the east.
 * Parallel stretches are at least five cells apart, so only long-range heroes
 * and corner tiles cover two stretches at once.
 *
 * To add a map: export another MapDef built the same way and point
 * CONTENT.map at it (data/index.ts).
 */
export const CROSSROADS: MapDef = {
  id: 'crossroads',
  cols: 40,
  rows: 28,
  path: [
    ...line([0, 4], [12, 4]),
    ...line([12, 5], [12, 12]),
    ...line([11, 12], [5, 12]),
    ...line([5, 13], [5, 22]),
    ...line([6, 22], [18, 22]),
    ...line([18, 21], [18, 8]),
    ...line([19, 8], [28, 8]),
    ...line([28, 9], [28, 20]),
    ...line([29, 20], [36, 20]),
    ...line([36, 19], [36, 10]),
  ],
};
