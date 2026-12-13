/**
 * The camp's geometry (ask A56, round 7 mockup v10 "Rift light", `docs/mockups/hud7/parts/v10-map.html`): the
 * Crossroads projected as light on an iron table. Pure numbers, no DOM: the road on the map plane, the CSS 3D
 * projection of a plane point onto the stage, where each section puts the camera at any stage size, the pillars of
 * light standing on the road, and where the dossier, the Begin flags and the record tags go.
 *
 * Stage units are the mockup's pixels. The stage is 1080 tall and at least 1728 wide (16:10); a wider window gives
 * it more width, a narrower one more height (`stageSize`). The map plane is 1700 x 1150, seen through a perspective
 * of 2300, scaled, tilted about x and turned about z, exactly as the mockup's CSS does it.
 */

export const PLANE_W = 1700;
export const PLANE_H = 1150;
export const PERSPECTIVE = 2300;
/** The stage's height and least width, in units (the mockup's 1920 x 1080 frame is one stage). */
export const STAGE_H = 1080;
export const STAGE_MIN_W = 1728;
/** The margin every plate keeps from the stage's edge. */
export const MARGIN = 24;
/** The bottom edge of the top plates (world, account, gear): 20 from the top, 88 tall. */
export const PLATE_BOTTOM = 108;

export interface Camera {
  /** Where the plane's centre sits on the stage. */
  x: number;
  y: number;
  /** Scale, tilt about x and turn about z (degrees). */
  s: number;
  tilt: number;
  turn: number;
}

export interface Pt {
  x: number;
  y: number;
}

/** A plane point on the stage, with the local scale (how long 1 plane unit is on screen there). */
export interface Projected extends Pt {
  k: number;
}

export type StopState = 'cleared' | 'open' | 'locked';

/** The stage for a window: one unit is `scale` CSS pixels; the stage is `w` x `h` units and fills the window. */
export function stageSize(winW: number, winH: number): { scale: number; w: number; h: number } {
  const scale = Math.max(0.01, Math.min(winH / STAGE_H, winW / STAGE_MIN_W));
  return { scale, w: winW / scale, h: winH / scale };
}

/**
 * The road on the plane: the Ward (0), the Adventures (1 to `stops`) and the rift (`stops + 1`), on one arc from the
 * bottom centre round the west to the top (the mockup's arc, with its small wobble so it reads as drawn by hand).
 */
export function roadPoints(stops: number): [number, number][] {
  const ox = 860;
  const oy = 560;
  const rx = 690;
  const ry = 450;
  const a0 = 90;
  const a1 = 284;
  const wob = [1, 1.0, 0.96, 1.03, 0.97, 1.03, 0.97, 1.02, 0.99, 0.97, 1.02, 1];
  const last = stops + 1;
  return Array.from({ length: stops + 2 }, (_, i) => {
    const w = i === 0 || i === last ? 1 : (wob[i] ?? 1);
    const t = Math.pow(i / last, 1.18);
    const a = ((a0 + (a1 - a0) * t) * Math.PI) / 180;
    return [ox + rx * w * Math.cos(a), oy + ry * w * Math.sin(a)];
  });
}

/** A smooth path through the road's points from `a` to `b` (Catmull-Rom as cubic Béziers), as SVG path data. */
export function roadPath(points: [number, number][], a: number, b: number): string {
  if (b <= a) return '';
  const f = (v: number) => v.toFixed(1);
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]!;
  let d = `M${f(at(a)[0])} ${f(at(a)[1])}`;
  for (let i = a; i < b; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0]!)} ${f(c1[1]!)} ${f(c2[0]!)} ${f(c2[1]!)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

const RAD = Math.PI / 180;

function projectRaw(cam: Camera, px: number, py: number): Pt {
  const u = px - PLANE_W / 2;
  const v = py - PLANE_H / 2;
  const c = Math.cos(cam.turn * RAD);
  const s = Math.sin(cam.turn * RAD);
  const u1 = u * c - v * s;
  const v1 = u * s + v * c;
  const x = cam.s * u1;
  const y = cam.s * v1 * Math.cos(cam.tilt * RAD);
  const z = cam.s * v1 * Math.sin(cam.tilt * RAD);
  const f = PERSPECTIVE / (PERSPECTIVE - z);
  return { x: cam.x + x * f, y: cam.y + y * f };
}

/**
 * A plane point on the stage: `scale3d(s) rotateX(tilt) rotateZ(turn)` about the plane's centre, then the
 * perspective from the camera point. `k` is the longer of two short plane steps on screen (the other is
 * foreshortened), as the mockup measured it.
 */
export function project(cam: Camera, px: number, py: number): Projected {
  const p = projectRaw(cam, px, py);
  const b = projectRaw(cam, px + 40, py);
  const c = projectRaw(cam, px, py + 40);
  const k = Math.max(Math.hypot(b.x - p.x, b.y - p.y), Math.hypot(c.x - p.x, c.y - p.y)) / 40;
  return { ...p, k };
}

/** The plane's CSS: its box (left, top) and transform, and the perspective origin of its parent. */
export function planeCss(cam: Camera): { left: number; top: number; transform: string; origin: string } {
  return {
    left: cam.x - PLANE_W / 2,
    top: cam.y - PLANE_H / 2,
    transform: `scale3d(${cam.s}, ${cam.s}, ${cam.s}) rotateX(${cam.tilt}deg) rotateZ(${cam.turn}deg)`,
    origin: `${cam.x}px ${cam.y}px`,
  };
}

export const lerpCamera = (a: Camera, b: Camera, t: number): Camera => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  s: a.s + (b.s - a.s) * t,
  tilt: a.tilt + (b.tilt - a.tilt) * t,
  turn: a.turn + (b.turn - a.turn) * t,
});

// ---------------------------------------------------------------------------------------------------------------
// Pillars

/** A pillar's height at local scale 1, and its width (the open one stands tall). */
const PILLAR_H: Record<StopState, number> = { cleared: 96, open: 210, locked: 64 };
const PILLAR_W: Record<StopState, number> = { cleared: 72, open: 120, locked: 52 };
/** The radius of a stop's head on the stage, full size and on the Runes arch (mini). */
export const HEAD_R: Record<StopState, number> = { cleared: 23, open: 32, locked: 21 };
export const HEAD_R_MINI: Record<StopState, number> = { cleared: 18, open: 25, locked: 16 };

export interface Pillar extends Projected {
  /** 1 to 10. */
  tier: number;
  state: StopState;
  /** The pillar's height and width on the stage; `top` is the centre of its head. */
  h: number;
  w: number;
  top: number;
  /** The head's radius. */
  r: number;
}

/**
 * Each stop's pillar: its foot on the road, its head above it. `mini` (0 to 1, 1 on the Runes arch, between while the
 * camera moves there) lowers them to 0.3 of their height and takes the small heads from halfway.
 */
export function pillars(cam: Camera, points: [number, number][], states: StopState[], mini = 0): Pillar[] {
  const low = 1 - 0.7 * mini;
  return states.map((state, i) => {
    const [px, py] = points[i + 1]!;
    const p = project(cam, px, py);
    const h = PILLAR_H[state] * p.k * low;
    return { ...p, tier: i + 1, state, h, w: PILLAR_W[state] * Math.max(0.7, p.k), top: p.y - h, r: (mini >= 0.5 ? HEAD_R_MINI : HEAD_R)[state] };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Sections: where each puts its panel, the camera and the sigil rail

export type Section = 'map' | 'runes' | 'progress' | 'prestige' | 'records';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The panels' sizes in the mockup (`docs/mockups/hud7/frames/v10-*.html`). */
export const PANEL = {
  progress: { width: 976 },
  records: { width: 992 },
  prestige: { height: 492 },
  runes: { top: 236, hand: 590, gap: 20 },
  /** The rail of four sigils: its full width, and the width with only the open section's label. */
  rail: { full: 820, compact: 500, height: 104, bottom: 10 },
} as const;

export interface SectionLayout {
  camera: Camera;
  /** The section's panel, or null on the bare map. */
  panel: Rect | null;
  /** The sigil rail's centre x, and whether it only has room for the open section's label. */
  railX: number;
  railCompact: boolean;
  /** Pillars stand low on the Runes arch (1), full height elsewhere (0). */
  mini: number;
  /** Record tags show their second line (the best clear time) only where the map has room. */
  tagsFull: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The rail's centre under a free span, and whether the full rail fits there. */
function rail(x0: number, x1: number): { railX: number; railCompact: boolean } {
  const room = x1 - x0 - 2 * MARGIN;
  const railCompact = room < PANEL.rail.full;
  const half = (railCompact ? PANEL.rail.compact : PANEL.rail.full) / 2;
  return { railX: clamp((x0 + x1) / 2, x0 + MARGIN + half, x1 - MARGIN - half), railCompact };
}

/**
 * Where a section puts the map and its panel on a `w` x `h` stage. At 1920 x 1080 every number is the mockup's;
 * elsewhere the camera keeps its place in the room the panel leaves and scales with that room. `reserveRight` is
 * the left edge of the account plate (top right): the Runes arch keeps clear of it, given the stops' `states`.
 */
export function sectionLayout(section: Section, w: number, h: number, reserveRight = w - 548, states?: StopState[]): SectionLayout {
  const dy = (h - STAGE_H) / 2;
  if (section === 'runes') {
    const r = Math.min(1, w / 1920);
    const camera: Camera = { x: w / 2, y: 178, s: 0.85 * r, tilt: 74, turn: 90 };
    // The arch's east end keeps clear of the account plate: any head that stands as high as the plate's bottom
    // stays left of it, and the arch moves left if not (without the states, every pillar counts as the tall open one).
    const points = roadPoints(10);
    const east = pillars(camera, points, states ?? Array<StopState>(10).fill('open'), 1)
      .filter((p) => p.top - p.r < PLATE_BOTTOM + 8)
      .map((p) => p.x + p.r);
    const over = Math.max(0, ...east) - (reserveRight - 12);
    if (over > 0) camera.x -= over;
    const top = PANEL.runes.top;
    return { camera, panel: { left: MARGIN, top, width: w - 2 * MARGIN, height: h - top - 122 }, ...rail(0, w), mini: 1, tagsFull: true };
  }
  if (section === 'progress') {
    const x0 = MARGIN + PANEL.progress.width;
    const room = w - x0;
    const r = Math.min(room / 920, 1.35);
    const camera: Camera = { x: x0 + room / 2 + 2 * r, y: 470 + dy, s: 0.55 * r, tilt: 45, turn: 0 };
    const rl = rail(x0, w);
    return { camera, panel: { left: MARGIN, top: MARGIN, width: PANEL.progress.width, height: h - 2 * MARGIN }, ...rl, railX: rl.railCompact ? rl.railX : clamp(camera.x, x0 + MARGIN + PANEL.rail.full / 2, w - MARGIN - PANEL.rail.full / 2), mini: 0, tagsFull: true };
  }
  if (section === 'records') {
    const x1 = w - MARGIN - PANEL.records.width;
    const room = x1;
    const r = Math.min(room / 904, 1.25);
    // The island's far side runs on under the glass: the road, on its west, stays in the room left of the panel.
    const camera: Camera = { x: room / 2 + 298 * r, y: 540 + dy, s: 0.78 * r, tilt: 45, turn: 0 };
    return { camera, panel: { left: x1, top: MARGIN, width: PANEL.records.width, height: h - 2 * MARGIN }, ...rail(0, x1), mini: 0, tagsFull: r > 0.9 };
  }
  if (section === 'prestige') {
    const r = Math.min(1, w / 1920);
    // 34 lower than the mockup's 748: an open pillar on the eighth stop stands tall, and its head must clear the panel.
    const camera: Camera = { x: w / 2 - 30 * r, y: 782 + (h - STAGE_H), s: 0.64 * r, tilt: 56, turn: 0 };
    return { camera, panel: { left: MARGIN, top: MARGIN, width: w - 2 * MARGIN, height: PANEL.prestige.height }, ...rail(0, w), mini: 0, tagsFull: true };
  }
  const r = Math.min(w / 1920, h / STAGE_H);
  const camera: Camera = { x: w / 2 + 30 * r, y: h / 2 + 20 * r, s: r, tilt: 45, turn: 0 };
  return { camera, panel: null, ...rail(0, w), mini: 0, tagsFull: true };
}

// ---------------------------------------------------------------------------------------------------------------
// The dossier, the Begin flags and the record tags

export const DOSSIER = { width: 948, height: 330 };
/** The dossier is the mockup's 948 wide where the stage has room for it beside a tall first pillar, 860 below 16:9. */
export const dossierSize = (w: number): { width: number; height: number } => ({ width: w >= 1880 ? DOSSIER.width : 860, height: DOSSIER.height });

/**
 * The dossier stands inside the road's arc, beside the eighth stop's foot (the mockup's place for the open stop); a
 * thread of light ties it to the chosen stop wherever that is. It never covers a stop: where a tall pillar would
 * stand in it (a fresh account's first stop is open), it rises, then moves right, until every head is clear. Kept
 * inside the stage, under the top plates and over the rail.
 */
export function dossierRect(cam: Camera, points: [number, number][], w: number, h: number, stops: Pillar[] = []): Rect {
  const size = dossierSize(w);
  const anchor = project(cam, points[8]![0], points[8]![1]);
  const left = clamp(Math.round(anchor.x + 96), MARGIN, w - MARGIN - size.width);
  const low = clamp(Math.round(anchor.y + 4), 124, h - 130 - size.height);
  const covers = (box: Rect) => stops.some((p) => hits(box, p.x, p.top, p.r + 6) || hits(box, p.x, p.y, 10));
  // Up first, then right: the nearest place to the mockup's that covers no stop.
  for (let x = left; x <= w - MARGIN - size.width; x += 8) {
    for (let top = low; top >= 124; top -= 6) {
      const box = { left: x, top, ...size };
      if (!covers(box)) return box;
    }
  }
  return { left, top: low, ...size };
}

const hits = (r: Rect, x: number, y: number, pad: number) => x > r.left - pad && x < r.left + r.width + pad && y > r.top - pad && y < r.top + r.height + pad;

/** The thread from a stop to a rectangle: from the stop's point to the rectangle's nearest edge, with a short elbow. */
export function threadPath(from: Pt, to: Rect): string {
  const cx = clamp(from.x, to.left, to.left + to.width);
  const cy = clamp(from.y, to.top, to.top + to.height);
  const f = (v: number) => v.toFixed(1);
  // Into the nearer side: a left or right edge gets a short horizontal run, a top or bottom edge a vertical one.
  if (cx === to.left || cx === to.left + to.width) {
    const ey = clamp(from.y, to.top + 30, to.top + to.height - 30);
    const ex = cx === to.left ? to.left : to.left + to.width;
    const elbow = ex + (cx === to.left ? -18 : 18);
    return `M${f(from.x)} ${f(from.y)} L${f(elbow)} ${f(ey)} H${f(ex)}`;
  }
  const ex = clamp(from.x, to.left + 30, to.left + to.width - 30);
  const ey = cy === to.top ? to.top : to.top + to.height;
  return `M${f(from.x)} ${f(from.y)} L${f(ex)} ${f(ey + (cy === to.top ? -14 : 14))} V${f(ey)}`;
}

/**
 * The Begin flag beside the chosen pillar's head while Settings is open: on its right unless that runs into the
 * Settings panel (`limit`, its left edge) or off the stage, then on its left; level with the head, or moved up or
 * down off any other head it would hide.
 */
export function settingsFlag(p: Pillar, size: { width: number; height: number }, limit: number, stops: Pillar[] = []): Rect {
  const sides = [p.x + 70, p.x - 70 - size.width].filter((l) => l >= MARGIN && l + size.width <= limit - 16);
  const level = Math.max(124, p.top - size.height / 2);
  const clear = (r: Rect) =>
    stops.every((q) => {
      if (q.tier === p.tier) return true;
      const nx = Math.max(r.left, Math.min(q.x, r.left + r.width));
      const ny = Math.max(r.top, Math.min(q.top, r.top + r.height));
      return Math.hypot(q.x - nx, q.top - ny) >= q.r + 6;
    });
  for (const dy of [0, 44, -44, 88, -88, 132, 176]) {
    for (const left of sides) {
      const r = { left, top: Math.max(124, level + dy), ...size };
      if (clear(r)) return r;
    }
  }
  return { left: sides[0] ?? Math.max(MARGIN, p.x - 70 - size.width), top: level, ...size };
}

/**
 * The Begin flag on the Runes arch: hung under the chosen pillar, in the strip between the arch's lowest foot and
 * the panels, kept between the Ward and the tear.
 */
export function runesFlag(p: Pillar, size: { width: number; height: number }, cam: Camera, points: [number, number][]): Rect {
  const ends = [project(cam, points[0]![0], points[0]![1]), project(cam, points.at(-1)![0], points.at(-1)![1])];
  const left = clamp(p.x + 44 - size.width, ends[0]!.x + 34, ends[1]!.x - 34 - size.width);
  // Under every foot of the arch above it (the feet beside it may hang lower).
  const feet = points
    .slice(1, -1)
    .map(([px, py]) => project(cam, px, py))
    .filter((f) => f.x > left - 24 && f.x < left + size.width + 24)
    .map((f) => f.y);
  const top = Math.min(PANEL.runes.top - size.height - 10, Math.max(p.y + 58, Math.max(0, ...feet) + 12));
  return { left, top, ...size };
}

/**
 * Where each record tag floats on the Records map, laid out by hand in the mockup so none crosses another:
 * [dx, dy, anchor, from]. The anchor is the tag's bottom centre (c), top centre (t), left (l) or right (r) edge
 * middle; the offset is from the pillar's head, or from its foot on the road.
 */
export const TAGS: Record<number, [number, number, 'c' | 't' | 'l' | 'r', 'head' | 'foot']> = {
  1: [62, 0, 'l', 'head'],
  2: [0, 50, 't', 'foot'],
  3: [-34, 48, 't', 'foot'],
  4: [62, 6, 'l', 'head'],
  5: [62, -16, 'l', 'head'],
  6: [-62, 0, 'r', 'head'],
  7: [-62, 0, 'r', 'head'],
  8: [0, -52, 'c', 'head'],
  9: [0, -46, 'c', 'head'],
  10: [0, -46, 'c', 'head'],
};

/** A record tag's box for its measured size, and the end of its thread on the tag; `lift` moves it up (see `spreadTags`). */
export function tagRect(p: Pillar, size: { width: number; height: number }, lift = 0): { rect: Rect; end: Pt; from: Pt } {
  const [dx, dy, anchor, from] = TAGS[p.tier] ?? [0, -50, 'c', 'head'];
  const ox = p.x + dx;
  const oy = (from === 'foot' ? p.y : p.top) + dy - lift;
  const { width, height } = size;
  const left = anchor === 'l' ? ox : anchor === 'r' ? ox - width : ox - width / 2;
  const top = anchor === 'c' ? oy - height : anchor === 't' ? oy : oy - height / 2;
  const end = { x: anchor === 'l' ? left : anchor === 'r' ? left + width : left + width / 2, y: anchor === 'c' ? top + height : anchor === 't' ? top : top + height / 2 };
  // The thread leaves the head's rim (or the foot's ring) toward the tag.
  const base = from === 'foot' ? { x: p.x, y: p.y } : { x: p.x, y: p.top };
  const rim = from === 'foot' ? 16 : p.r + 4;
  const len = Math.hypot(end.x - base.x, end.y - base.y) || 1;
  return { rect: { left, top, width, height }, end, from: { x: base.x + ((end.x - base.x) / len) * rim, y: base.y + ((end.y - base.y) / len) * rim } };
}

/**
 * How far to lift each record tag so no two overlap: where the road bends tightly (a long fastest time on a far
 * Adventure) a tag would sit on its neighbour's corner. Tags are settled in order; each one that touches an earlier
 * one moves up just clear of it, or down when that would leave the stage's top margin.
 */
export function spreadTags(rects: Rect[], gap = 6, top = MARGIN): number[] {
  const placed: Rect[] = [];
  return rects.map((r) => {
    let lift = 0;
    for (let tries = 0; tries < rects.length; tries++) {
      const at = r.top - lift;
      const hit = placed.find((o) => r.left < o.left + o.width && o.left < r.left + r.width && at < o.top + o.height + gap && o.top < at + r.height + gap);
      if (!hit) break;
      const up = at + r.height + gap - hit.top;
      lift = at - up >= top ? lift + up : lift - (hit.top + hit.height + gap - at);
    }
    placed.push({ ...r, top: r.top - lift });
    return lift;
  });
}

/**
 * Where the first-clear tip stands: at `prefer` (its row's height) when that leaves every pillar's head and foot in
 * sight, else at the nearest height between `lo` and `hi` that does. The stop it names keeps its two rings clear.
 */
export function clearTipTop(prefer: number, box: { left: number; width: number; height: number }, stops: Pillar[], target: number, lo: number, hi: number): number {
  const near = (x: number, y: number, top: number, reach: number) =>
    Math.hypot(x - Math.max(box.left, Math.min(x, box.left + box.width)), y - Math.max(top, Math.min(y, top + box.height))) < reach;
  const hits = (top: number) => stops.some((p) => near(p.x, p.top, top, p.tier === target ? 62 : p.r + 10) || near(p.x, p.y, top, 22));
  const start = Math.max(lo, Math.min(prefer, hi));
  for (let d = 0; d <= hi - lo; d += 4) {
    if (start - d >= lo && !hits(start - d)) return start - d;
    if (start + d <= hi && !hits(start + d)) return start + d;
  }
  return start;
}

/**
 * The tip over a locked stop: above its head as the mockup draws it, slid sideways, beside the head (slid up or
 * down), lifted a little higher, or under it, whichever first leaves every other head in sight, stays on the stage
 * and keeps off `avoid` (the dossier); failing that, the first that leaves the heads in sight. `side` is the tip's
 * edge that carries the arrow, `pointer` the arrow's place along it.
 */
export function stopTipBox(
  p: Pillar,
  stops: Pillar[],
  size: { width: number; height: number },
  w: number,
  h: number,
  avoid: Rect[] = [],
): { left: number; top: number; side: 'below' | 'above' | 'left' | 'right'; pointer: number } {
  const { width: W, height: H } = size;
  const gap = 14;
  const above = p.top - p.r - gap - H;
  const slides = [0, -0.3, 0.3, -0.42, 0.42].map((f) => p.x - W / 2 + f * W);
  const options = [
    ...slides.map((left) => ({ left, top: above, side: 'below' as const, pointer: p.x - left })),
    ...[0, 0.3, -0.3].flatMap((f) => [
      { left: p.x + p.r + gap, top: p.top - H / 2 + f * H, side: 'left' as const, pointer: H / 2 - f * H },
      { left: p.x - p.r - gap - W, top: p.top - H / 2 + f * H, side: 'right' as const, pointer: H / 2 - f * H },
    ]),
    ...[24, 48].flatMap((lift) => slides.map((left) => ({ left, top: above - lift, side: 'below' as const, pointer: p.x - left }))),
    // Last, under the head, over its own beam.
    ...slides.map((left) => ({ left, top: p.top + p.r + gap, side: 'above' as const, pointer: p.x - left })),
  ];
  const fits = (o: { left: number; top: number }) => o.left >= MARGIN && o.left + W <= w - MARGIN && o.top >= MARGIN && o.top + H <= h - MARGIN;
  const clear = (o: { left: number; top: number }) =>
    stops.every((q) => {
      if (q.tier === p.tier) return true;
      const nx = Math.max(o.left, Math.min(q.x, o.left + W));
      const ny = Math.max(o.top, Math.min(q.top, o.top + H));
      return Math.hypot(q.x - nx, q.top - ny) >= q.r + 2;
    });
  const off = (o: { left: number; top: number }) => avoid.every((r) => o.left >= r.left + r.width || r.left >= o.left + W || o.top >= r.top + r.height || r.top >= o.top + H);
  return options.find((o) => fits(o) && clear(o) && off(o)) ?? options.find((o) => fits(o) && clear(o)) ?? options.find(fits) ?? options[0]!;
}
