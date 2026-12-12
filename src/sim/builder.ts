import { DT, OK, fail, type Sim } from './core';
import { recomputeAllStats } from './heroes';
import { tileKey, type MapRuntime } from './map';
import type { BuilderState, CommandResult, HeroState } from './types';

/**
 * The Builder (DESIGN.md 3.2, owner 2026-12-12: "Builder should be able to move ... When you decide on a spot,
 * it will be 0% progress, you can right click builder to finish the hero"). A hero placed from the bench starts
 * unfinished. The Builder walks to her, stands beside her and finishes her over `finishSeconds`; then she fights.
 * Placing a hero sends the Builder to her at once (the last placed wins); an earlier unfinished hero waits
 * until the player sends the Builder to her (`builderFinish`). It walks around buildings and may cross the road
 * and hero cells. It runs in the prep phase too: `step` advances it there and nothing else.
 */

/** Farthest the Builder may stand from a hero's middle and still work on her: a diagonal neighbour is 1.41. */
export const WORK_REACH = 1.5;
/** Extra route cost for ending on a road cell, so it prefers to work from the grass. */
const ROAD_PENALTY = 1.5;

const NEIGHBOURS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

/** The Builder at its start cell, idle. */
export function newBuilder(map: MapRuntime): BuilderState {
  const { cols } = map.def;
  const x = (map.builderStart % cols) + 0.5;
  const y = Math.floor(map.builderStart / cols) + 0.5;
  return { x, y, prevX: x, prevY: y, job: null, route: [], working: false };
}

/** The cell the Builder stands in. */
function cellOf(map: MapRuntime, b: BuilderState): number {
  const { cols, rows } = map.def;
  const col = Math.min(cols - 1, Math.max(0, Math.floor(b.x)));
  const row = Math.min(rows - 1, Math.max(0, Math.floor(b.y)));
  return tileKey(map.def, col, row);
}

/**
 * Walking cost from `start` to every cell (Infinity where it cannot go) and the cell each is reached from.
 * Eight directions; a diagonal step needs both cells beside it free, so it never cuts a building's corner.
 */
function walkCosts(map: MapRuntime, start: number): { cost: Float64Array; from: Int32Array } {
  const { cols, rows } = map.def;
  const n = cols * rows;
  const cost = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  const free = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && !map.buildingTiles.has(r * cols + c);
  cost[start] = 0;
  // The map is small (17 by 12): a plain scan for the cheapest open cell is fast enough and fully repeatable.
  for (;;) {
    let best = -1;
    for (let k = 0; k < n; k++) if (!done[k] && cost[k]! < Infinity && (best < 0 || cost[k]! < cost[best]! - 1e-9)) best = k;
    if (best < 0) break;
    done[best] = 1;
    const c = best % cols;
    const r = Math.floor(best / cols);
    for (const [dc, dr, step] of NEIGHBOURS) {
      const nc = c + dc;
      const nr = r + dr;
      if (!free(nc, nr)) continue;
      if (dc !== 0 && dr !== 0 && (!free(c + dc, r) || !free(c, r + dr))) continue;
      const key = nr * cols + nc;
      const next = cost[best]! + step;
      if (next < cost[key]! - 1e-9) {
        cost[key] = next;
        from[key] = best;
      }
    }
  }
  return { cost, from };
}

/** The cells from `start` (left out) to `goal`, in order. */
function routeOf(from: Int32Array, start: number, goal: number): number[] {
  const route: number[] = [];
  for (let k = goal; k !== start && k >= 0; k = from[k]!) route.push(k);
  return route.reverse();
}

/** Plans the walk to a cell. Returns false when the cell cannot be reached. */
function walkTo(sim: Sim, goal: number): boolean {
  const b = sim.state.builder;
  const start = cellOf(sim.map, b);
  const { cost, from } = walkCosts(sim.map, start);
  if (cost[goal] === Infinity) return false;
  // Already in the goal cell: step to its middle.
  b.route = goal === start ? [goal] : routeOf(from, start, goal);
  delete b.dest;
  return true;
}

/**
 * Plans the walk to a cell beside the hero: the nearest free neighbour, grass before road. With no free
 * neighbour it heads for her own cell; with nothing reachable it stays and works from where it stands.
 */
function walkToHero(sim: Sim, hero: HeroState): void {
  const s = sim.state;
  const map = sim.map;
  const { cols, rows } = map.def;
  const b = s.builder;
  delete b.dest;
  const start = cellOf(map, b);
  const { cost, from } = walkCosts(map, start);
  const taken = (c: number, r: number): boolean => s.heroes.some((h) => h.col === c && h.row === r);
  let goal = -1;
  let goalScore = Infinity;
  for (const allowHeroes of [false, true]) {
    for (const [dc, dr] of NEIGHBOURS) {
      const c = hero.col + dc;
      const r = hero.row + dr;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const key = r * cols + c;
      if (cost[key] === Infinity || (!allowHeroes && taken(c, r))) continue;
      const score = cost[key]! + (map.pathTiles.has(key) ? ROAD_PENALTY : 0);
      if (score < goalScore - 1e-9 || (Math.abs(score - goalScore) <= 1e-9 && key < goal)) {
        goal = key;
        goalScore = score;
      }
    }
    if (goal >= 0) break;
  }
  if (goal < 0) {
    const own = tileKey(map.def, hero.col, hero.row);
    if (cost[own] !== Infinity) goal = own;
  }
  if (goal < 0) {
    b.route = [];
    return;
  }
  // Already standing close enough in the right cell: no walk at all.
  if (goal === start && nearHero(b, hero)) {
    b.route = [];
    return;
  }
  b.route = goal === start ? [goal] : routeOf(from, start, goal);
}

function nearHero(b: BuilderState, hero: HeroState): boolean {
  return Math.hypot(hero.col + 0.5 - b.x, hero.row + 0.5 - b.y) <= WORK_REACH + 1e-6;
}

/** Sends the Builder to finish a hero on the field, replacing its job. The caller checks she is unfinished. */
export function assignJob(sim: Sim, hero: HeroState): void {
  const b = sim.state.builder;
  b.job = hero.uid;
  b.working = false;
  walkToHero(sim, hero);
}

/** The hero left the field or moved: the Builder drops her (left) or walks to her new cell (moved). */
export function heroLeftOrMoved(sim: Sim, hero: HeroState): void {
  const b = sim.state.builder;
  if (b.job !== hero.uid) return;
  if (hero.col >= 0 && hero.progress < 1) {
    assignJob(sim, hero);
    return;
  }
  b.job = null;
  b.working = false;
  b.route = [];
}

// ---------- commands ----------

export function builderFinish(sim: Sim, heroUid: number): CommandResult {
  const hero = sim.state.heroes.find((h) => h.uid === heroUid);
  if (!hero) return fail('that hero is not on the field');
  if (hero.progress >= 1) return fail('she is already finished');
  if (sim.state.builder.job === heroUid) return OK;
  assignJob(sim, hero);
  return OK;
}

export function builderMove(sim: Sim, col: number, row: number, x?: number, y?: number): CommandResult {
  const def = sim.map.def;
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0 || col >= def.cols || row >= def.rows) {
    return fail('outside the map');
  }
  const key = tileKey(def, col, row);
  if (sim.map.buildingTiles.has(key)) return fail('the Builder cannot stand on a building');
  const b = sim.state.builder;
  if (!walkTo(sim, key)) return fail('the Builder cannot get there');
  // The exact point clicked, kept a little inside the cell so it never stands on a building's edge.
  if (Number.isFinite(x) && Number.isFinite(y)) {
    const inside = (v: number, lo: number) => Math.min(lo + 0.95, Math.max(lo + 0.05, v));
    b.dest = { x: inside(x!, col), y: inside(y!, row) };
  }
  b.job = null;
  b.working = false;
  return OK;
}

// ---------- step ----------

/** One step of the Builder: walk, then work. Runs in the prep phase and in combat. */
export function updateBuilder(sim: Sim): void {
  const s = sim.state;
  const b = s.builder;
  const { cols } = sim.map.def;
  b.prevX = b.x;
  b.prevY = b.y;

  let budget = sim.content.balance.builder.speed * (1 + sim.perks.builderSpeed) * DT;
  while (budget > 1e-9 && b.route.length > 0) {
    const key = b.route[0]!;
    // The last cell of a move order ends on the point clicked; every other cell on its middle.
    const exact = b.route.length === 1 && b.dest ? b.dest : null;
    const tx = exact ? exact.x : (key % cols) + 0.5;
    const ty = exact ? exact.y : Math.floor(key / cols) + 0.5;
    const dx = tx - b.x;
    const dy = ty - b.y;
    const d = Math.hypot(dx, dy);
    if (d <= budget) {
      b.x = tx;
      b.y = ty;
      budget -= d;
      b.route.shift();
    } else {
      b.x += (dx / d) * budget;
      b.y += (dy / d) * budget;
      budget = 0;
    }
  }

  if (b.job === null) {
    b.working = false;
    return;
  }
  const hero = s.heroes.find((h) => h.uid === b.job);
  if (!hero || hero.progress >= 1) {
    b.job = null;
    b.working = false;
    return;
  }
  if (b.route.length > 0) {
    b.working = false;
    return;
  }
  // Arrived. If she is out of reach (nothing nearer could be reached), it works from where it stands.
  if (!nearHero(b, hero) && !b.working) {
    walkToHero(sim, hero);
    if (b.route.length > 0) return;
  }
  b.working = true;
  hero.progress = Math.min(1, hero.progress + (DT * (1 + sim.perks.builderSpeed)) / sim.content.balance.builder.finishSeconds);
  if (hero.progress < 1 - 1e-9) return;
  hero.progress = 1;
  hero.cooldown = 0;
  b.job = null;
  b.working = false;
  sim.events.push({ type: 'heroFinished', heroUid: hero.uid, col: hero.col, row: hero.row });
  recomputeAllStats(sim); // her auras reach the others from now on
}

/** True when the hero fights: on the field and finished. */
export function isFinished(hero: HeroState): boolean {
  return hero.col >= 0 && hero.progress >= 1;
}
