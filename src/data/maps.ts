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
 * The jam map, 17 x 12 cells, with a road two cells wide. Enemies enter at the
 * rift in the north-west corner, run down the west side, double back through a
 * tight U, cross the top, hook back through the middle, and loop south to the
 * core.
 *
 * A hero can stand on any cell that is not road and not under a building
 * (owner, 2026-12-12: "you can place the hero on ANY tile, dont make
 * pre-determined slots"). The pockets between two stretches of road are two
 * cells deep, so two heroes fit above each other.
 *
 * Columns 15 and 16 and rows 10 and 11 are kept free for clickable buildings
 * (shop, portal and so on; see DESIGN.md). The road is 42 cells long, the same
 * as the map before it, so wave pacing carries over.
 *
 * To add a map: export another MapDef built the same way and point
 * CONTENT.map at it (data/index.ts).
 */
export const CROSSROADS: MapDef = {
  id: 'crossroads',
  name: 'The Crossroads',
  cols: 17,
  rows: 12,
  pathWidth: 2,
  path: [
    ...line([1, 0], [1, 6]),
    ...line([2, 6], [4, 6]),
    ...line([4, 5], [4, 0]),
    ...line([5, 0], [13, 0]),
    ...line([13, 1], [13, 4]),
    ...line([12, 4], [8, 4]),
    ...line([8, 5], [8, 8]),
    ...line([9, 8], [13, 8]),
  ],
  buildings: [
    { id: 'tavern', col: 15, row: 2, cols: 2, rows: 2 }, // east edge, beside the top stretch
    { id: 'armoury', col: 2, row: 10, cols: 2, rows: 2 }, // south-west, below the lawn south of the U
    { id: 'portal', col: 10, row: 10, cols: 2, rows: 2 }, // south, beside the last stretch and the core
  ],
  builder: [15, 6], // the Builder's start: east edge, between the Tavern and the core
};
