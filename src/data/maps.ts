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
 * The jam map, 18 x 11 cells. It is small on purpose: the default camera holds
 * the whole road, and a hero fills a whole cell. Enemies enter at the rift on
 * the north edge (top left), run down the west side, double back through a
 * tight U, cross the top, hook back through the middle, loop through a second
 * U and reach the core.
 *
 * The road keeps to columns 1 to 14 and rows 0 to 7, wide and shallow like the
 * part of the screen above the HUD, and narrower towards the south, where the
 * tilted camera sees less to the sides.
 *
 * Heroes stand only on `spots`: small pockets of two or three cells. Pockets
 * between two stretches of road are the strong ones; the outer ones see one
 * stretch. Column 16 and row 9 are kept free for clickable buildings (shop,
 * portal and so on; see DESIGN.md).
 *
 * To add a map: export another MapDef built the same way and point
 * CONTENT.map at it (data/index.ts).
 */
export const CROSSROADS: MapDef = {
  id: 'crossroads',
  cols: 18,
  rows: 11,
  path: [
    ...line([1, 0], [1, 5]),
    ...line([2, 5], [3, 5]),
    ...line([3, 4], [3, 1]),
    ...line([4, 1], [14, 1]),
    ...line([14, 2], [14, 4]),
    ...line([13, 4], [7, 4]),
    ...line([7, 5], [7, 7]),
    ...line([8, 7], [9, 7]),
    [9, 6],
    ...line([10, 6], [13, 6]),
  ],
  spots: [
    // inside the tight western U: both legs in reach
    [2, 2], [2, 3],
    // the open ground between the western U and the middle U
    [4, 4],
    [5, 2], [5, 3],
    [4, 6], [5, 6], [6, 6],
    // between the top stretch and the middle one: two heroes fit above each other
    [9, 2], [9, 3],
    [12, 2], [12, 3],
    // inside the middle U
    [8, 5], [8, 6],
    // between the middle stretch and the last one
    [10, 5], [11, 5], [12, 5],
    // south of the last stretch
    [10, 7], [11, 7], [12, 7],
  ],
};
