import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  type Raycaster,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL, GROUND_HEIGHT } from './layout';
import { bakeSurface, fbm, glowTexture, hash, mix, smoothstep, type SurfaceMaps } from './procedural';

/**
 * The clickable buildings on the map: the Tavern (heroes), the Armoury (items)
 * and the Portal (contracts). Each is built at startup from boxes, cylinders
 * and wedges, painted with vertex colours over one shared grain texture, so
 * the game ships no model or image files for them.
 *
 * Every building is modelled facing south (+Z), towards the camera, on a 2 by 2
 * cell footprint (4 by 4 world units) with its origin at the middle of the
 * footprint on the grass. The camera looks down at 56 degrees, so roofs and the
 * south faces are what the player sees; the doors, the forge mouth and the
 * disc face that way. Shapes are bold and the palette is muted: only the small
 * lit parts (windows, the forge, the portal disc) may outshine the heroes.
 *
 * Draw calls: per building one mesh for the solid parts (casts and receives
 * shadows), one for its lit parts and one for the soft light pools on the
 * ground; the Portal adds its disc (two layers on `high`), and one instanced
 * mesh carries the smoke of every chimney. A soft ring under the footprint is
 * drawn only while a building is hovered (faint) or open.
 */
export type BuildingId = 'tavern' | 'armoury' | 'portal';

/** Where a building stands: its top-left cell and its size, in map cells. */
export interface BuildingSpec {
  id: BuildingId;
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export interface BuildingViews {
  /** Add to the scene. */
  group: Group;
  /** World point just above the roof, for a DOM nameplate. */
  anchor(id: BuildingId): Vector3;
  /** The building whose drawn meshes the ray hits first, or null. */
  pick(raycaster: Raycaster): BuildingId | null;
  /** The pointer is over this building (null: over none). */
  setHover(id: BuildingId | null): void;
  /** This building's window is open (null: none is). */
  setOpen(id: BuildingId | null): void;
  /** Animation; call every frame with real seconds. */
  update(dt: number): void;
  /** What the buildings cost to draw, for a dev check. Shadow casting adds one call per building. */
  readonly stats: { meshes: number; triangles: number };
  dispose(): void;
}

/** The footprint every building is modelled on, in world units. */
const FOOTPRINT = 2 * CELL;
/** World units per repeat of the grain texture. */
const GRAIN_REPEAT = 1.9;
/** Highlight levels: a hovered building lifts a little, an open one clearly. */
const HOVER_LEVEL = 0.6;
const OPEN_LEVEL = 1;
/** How fast the highlight follows the pointer, per second. Higher is snappier. */
const HIGHLIGHT_EASE = 12;
/** How much an open building's light is lifted, per channel (a hovered one gets `HOVER_LEVEL` of it): brighter and a touch warmer. */
const HIGHLIGHT_LIFT = [0.3, 0.26, 0.16] as const;
/** The soft ring under an open building: the hero selection colour. */
const HIGHLIGHT_COLOR = '#ffd66b';

/** Chimney smoke: puffs per second through their whole life, how high they rise and their largest radius, in world units. */
const SMOKE = { rate: 0.22, rise: 1.6, size: 0.26 };
/** Segment counts and texture sizes per quality tier. `low` is for software renderers. */
const QUALITY = {
  high: { segments: 10, grain: 256, swirl: 256, relief: true, discLayers: 2, puffs: 5 },
  low: { segments: 7, grain: 128, swirl: 128, relief: false, discLayers: 1, puffs: 3 },
};

/** The palette. Muted, so the heroes stay the most colourful things on the map. */
const PAINT = {
  stone: '#8c8780',
  stoneDark: '#6a645f',
  stoneWarm: '#97887a',
  flag: '#6f6a66',
  plaster: '#c4b392',
  timber: '#4a3122',
  wood: '#7a5536',
  woodLight: '#97704a',
  tiles: '#7c4636',
  slate: '#4e5869',
  iron: '#3a3d45',
  steel: '#9aa0a8',
  gold: '#c79a3e',
  shieldRed: '#8c3b32',
  shieldBlue: '#3e5b82',
  portalStoneLight: '#9b96a6',
  portalStone: '#7f7a8c',
  portalStoneDark: '#5d5869',
  ember: '#2a1a14',
};
/** Lit colours, in linear light above 1 so they bloom through the tone curve. */
const lit = (hex: ColorRepresentation, strength: number): Color => new Color(hex).multiplyScalar(strength);
const GLOW = {
  window: lit('#ff9a3c', 1.7),
  windowDim: lit('#ff8a35', 1.2),
  forge: lit('#ff7a24', 3.2),
  forgeCore: lit('#ffd27a', 3.6),
  rift: lit('#d46bff', 2.6),
  riftPink: lit('#ff6fd8', 2.4),
};

export type Layer = 'solid' | 'glow' | 'pool';
/** What a build function hands back: the roof height for the nameplate, and where smoke leaves a chimney. */
interface Built {
  top: number;
  smoke?: { x: number; y: number; z: number; color: string };
}
/** Where the Portal's disc sits in its building's frame, and how far it leans back. */
interface DiscPlacement {
  y: number;
  z: number;
  radius: number;
  lean: number;
}
type Rotation = readonly [number, number, number];
interface PartOptions {
  /** Euler angles (XYZ order) about the part's anchor. */
  rot?: Rotation;
  layer?: Layer;
  /** Random brightness spread of this part, ± this share. */
  jitter?: number;
}

const euler = new Euler();
const quaternion = new Quaternion();
const unitScale = new Vector3(1, 1, 1);
const anchorPoint = new Vector3();

/**
 * Collects the parts of one building into three merged geometries: solid,
 * lit and ground light. Every part is flat shaded, gets planar UVs in world
 * units (so the grain has one scale everywhere) and one vertex colour with a
 * small random spread, which keeps neighbouring planks and stones apart.
 */
export class Kit {
  private readonly parts: Record<Layer, BufferGeometry[]> = { solid: [], glow: [], pool: [] };
  private readonly frames: Matrix4[] = [new Matrix4()];
  private count = 0;

  constructor(
    readonly segments: number,
    private readonly seed: number,
  ) {}

  /** Runs `build` with the origin moved to (x, y, z) and turned by `turn`: an angle about Y, or Euler angles. */
  frame(x: number, y: number, z: number, turn: number | Rotation, build: () => void): void {
    const [rx, ry, rz] = typeof turn === 'number' ? [0, turn, 0] : turn;
    quaternion.setFromEuler(euler.set(rx, ry, rz));
    this.frames.push(this.top().clone().multiply(new Matrix4().compose(anchorPoint.set(x, y, z), quaternion, unitScale)));
    build();
    this.frames.pop();
  }

  private top(): Matrix4 {
    return this.frames[this.frames.length - 1]!;
  }

  add(source: BufferGeometry, x: number, y: number, z: number, color: ColorRepresentation, options: PartOptions = {}): void {
    const layer = options.layer ?? 'solid';
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    source.dispose();
    for (const name of Object.keys(geometry.attributes)) {
      if (name === 'position' || (layer === 'pool' && name === 'uv')) continue;
      geometry.deleteAttribute(name);
    }
    const [rx, ry, rz] = options.rot ?? [0, 0, 0];
    quaternion.setFromEuler(euler.set(rx, ry, rz));
    geometry.applyMatrix4(this.top().clone().multiply(new Matrix4().compose(anchorPoint.set(x, y, z), quaternion, unitScale)));
    geometry.computeVertexNormals();
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const n = position.count;
    if (layer !== 'pool') {
      // Planar UVs along the face's main axis, in world units.
      const uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const ax = Math.abs(normal.getX(i));
        const ay = Math.abs(normal.getY(i));
        const az = Math.abs(normal.getZ(i));
        const px = position.getX(i);
        const py = position.getY(i);
        const pz = position.getZ(i);
        const [u, v] = ay >= ax && ay >= az ? [px, pz] : ax >= az ? [pz, py] : [px, py];
        uv[i * 2] = u / GRAIN_REPEAT;
        uv[i * 2 + 1] = v / GRAIN_REPEAT;
      }
      geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    }
    const jitter = options.jitter ?? (layer === 'solid' ? 0.06 : 0);
    const base = new Color(color).multiplyScalar(1 + jitter * (hash(this.count++, 3, this.seed) * 2 - 1));
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) base.toArray(colors, i * 3);
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    this.parts[layer].push(geometry);
  }

  /** A box centred on (x, y, z). */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: ColorRepresentation, options?: PartOptions): void {
    this.add(new BoxGeometry(w, h, d), x, y, z, color, options);
  }

  /** A box standing on y: its bottom face is centred on (x, y, z). */
  block(w: number, h: number, d: number, x: number, y: number, z: number, color: ColorRepresentation, options?: PartOptions): void {
    this.add(new BoxGeometry(w, h, d).translate(0, h / 2, 0), x, y, z, color, options);
  }

  /** An upright cylinder or cone standing on y, centred on (x, z). */
  cylinder(top: number, bottom: number, h: number, x: number, y: number, z: number, color: ColorRepresentation, options: PartOptions & { segments?: number } = {}): void {
    const geometry = new CylinderGeometry(top, bottom, h, options.segments ?? this.segments, 1).translate(0, h / 2, 0);
    this.add(geometry, x, y, z, color, options);
  }

  /** A gable: a triangular prism whose base (width `w` across X, depth `d` along Z) is centred on (x, y, z), apex `h` above. */
  wedge(w: number, h: number, d: number, x: number, y: number, z: number, color: ColorRepresentation, options?: PartOptions): void {
    const a = [-w / 2, 0], b = [w / 2, 0], c = [0, h];
    const f = d / 2;
    // Front and back triangles, the two slopes and the floor, as separate flat faces.
    // prettier-ignore
    const p = [
      a[0]!, a[1]!, f, b[0]!, b[1]!, f, c[0]!, c[1]!, f,
      b[0]!, b[1]!, -f, a[0]!, a[1]!, -f, c[0]!, c[1]!, -f,
      a[0]!, a[1]!, -f, a[0]!, a[1]!, f, c[0]!, c[1]!, f, a[0]!, a[1]!, -f, c[0]!, c[1]!, f, c[0]!, c[1]!, -f,
      b[0]!, b[1]!, f, b[0]!, b[1]!, -f, c[0]!, c[1]!, -f, b[0]!, b[1]!, f, c[0]!, c[1]!, -f, c[0]!, c[1]!, f,
      a[0]!, a[1]!, f, a[0]!, a[1]!, -f, b[0]!, b[1]!, -f, a[0]!, a[1]!, f, b[0]!, b[1]!, -f, b[0]!, b[1]!, f,
    ];
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(p, 3));
    this.add(geometry, x, y, z, color, options);
  }

  /**
   * A roof tier: a box whose top face is smaller than its bottom one. The bottom (`w0` by `d0`) is
   * centred on (x, y, z), the top (`w1` by `d1`) lies `h` above it. It has no floor.
   */
  frustum(w0: number, d0: number, w1: number, d1: number, h: number, x: number, y: number, z: number, color: ColorRepresentation, options?: PartOptions): void {
    const lo = [[-w0 / 2, 0, -d0 / 2], [w0 / 2, 0, -d0 / 2], [w0 / 2, 0, d0 / 2], [-w0 / 2, 0, d0 / 2]] as const;
    const hi = [[-w1 / 2, h, -d1 / 2], [w1 / 2, h, -d1 / 2], [w1 / 2, h, d1 / 2], [-w1 / 2, h, d1 / 2]] as const;
    const p: number[] = [];
    const tri = (a: readonly number[], b: readonly number[], c: readonly number[]): void => void p.push(...a, ...b, ...c);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      tri(lo[i]!, hi[j]!, lo[j]!);
      tri(lo[i]!, hi[i]!, hi[j]!);
    }
    tri(hi[0], hi[2], hi[1]);
    tri(hi[0], hi[3], hi[2]);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(p, 3));
    this.add(geometry, x, y, z, color, options);
  }

  /** A box running from a to b in the frame's XY plane (a wall brace, a roof edge), `w` thick there and `d` deep. */
  strut(ax: number, ay: number, bx: number, by: number, w: number, d: number, z: number, color: ColorRepresentation, options: PartOptions = {}): void {
    const length = Math.hypot(bx - ax, by - ay);
    this.box(length, w, d, (ax + bx) / 2, (ay + by) / 2, z, color, { ...options, rot: [0, 0, Math.atan2(by - ay, bx - ax)] });
  }

  /** A flat round pool of light on the ground (or on whatever stands at y). */
  pool(radius: number, x: number, y: number, z: number, color: Color, stretch = 1): void {
    this.add(new PlaneGeometry(radius * 2 * stretch, radius * 2).rotateX(-Math.PI / 2), x, y, z, color, { layer: 'pool' });
  }

  build(layer: Layer): BufferGeometry | null {
    const parts = this.parts[layer];
    if (parts.length === 0) return null;
    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    parts.length = 0;
    if (!merged) throw new Error(`buildings: could not merge the ${layer} parts`);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }
}

// ---------- shared pieces ----------

/**
 * A pitched roof whose ridge runs along the frame's Z axis: stepped courses of
 * tiles on both slopes, dark barge boards on both gable ends, a ridge cap, and
 * the gable walls underneath. `span` is the horizontal distance from the ridge
 * to the eave, the eave sits at `eaveY`, and the walls below are `wallHalf`
 * wide on each side of the ridge and `wallDepth` deep.
 */
function gableRoof(
  kit: Kit,
  r: {
    span: number;
    rise: number;
    length: number;
    eaveY: number;
    wallHalf: number;
    wallDepth: number;
    courses: number;
    thickness: number;
    roof: string;
    trim: string;
    gable: string;
  },
): { ridgeY: number; slope: number } {
  const angle = Math.atan2(r.rise, r.span);
  const slopeLength = Math.hypot(r.span, r.rise);
  const step = 0.04;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (const side of [-1, 1]) {
    for (let i = 0; i < r.courses; i++) {
      const s = ((i + 0.5) / r.courses) * slopeLength;
      const lift = r.thickness / 2 + (r.courses - 1 - i) * step;
      const x = side * r.span - side * cos * s + side * sin * lift;
      const y = r.eaveY + sin * s + cos * lift;
      kit.box(slopeLength / r.courses + 0.05, r.thickness, r.length, x, y, 0, r.roof, { rot: [0, 0, -side * angle], jitter: 0.07 });
    }
    // Barge boards: the dark edge that draws the roof's outline on each gable.
    const lift = r.thickness / 2 + step;
    const x = side * r.span * 0.5 + side * sin * lift;
    const y = r.eaveY + r.rise * 0.5 + cos * lift;
    for (const end of [-1, 1]) {
      kit.box(slopeLength + 0.12, r.thickness + 0.1, 0.08, x, y, end * (r.length / 2 + 0.02), r.trim, { rot: [0, 0, -side * angle], jitter: 0.03 });
    }
    // Eave board along the bottom edge of the slope.
    kit.box(0.1, 0.12, r.length + 0.1, side * (r.span + 0.02), r.eaveY - 0.02, 0, r.trim, { jitter: 0.03 });
  }
  const ridgeY = r.eaveY + r.rise + r.thickness / cos;
  kit.box(0.24, 0.14, r.length + 0.08, 0, ridgeY - 0.02, 0, r.trim, { jitter: 0.03 });
  // The gable walls under the slopes, flush with the walls below.
  const wallY = r.eaveY + (r.span - r.wallHalf) * Math.tan(angle);
  kit.wedge(r.wallHalf * 2, r.eaveY + r.rise - wallY, r.wallDepth, 0, wallY, 0, r.gable);
  return { ridgeY, slope: angle };
}

/**
 * A lit window on a wall whose outer face is the frame's z = 0 plane: a timber
 * surround, the glowing pane, a cross of glazing bars and a sill.
 */
function windowPane(kit: Kit, w: number, h: number, glow: Color, trim: string, bars = true): void {
  kit.box(w + 0.16, h + 0.16, 0.06, 0, 0, 0.03, trim, { jitter: 0.03 });
  kit.box(w, h, 0.02, 0, 0, 0.065, glow, { layer: 'glow' });
  if (bars) {
    kit.box(0.05, h, 0.03, 0, 0, 0.085, trim, { jitter: 0 });
    kit.box(w, 0.05, 0.03, 0, 0, 0.085, trim, { jitter: 0 });
  }
  kit.box(w + 0.26, 0.07, 0.16, 0, -h / 2 - 0.08, 0.06, trim, { jitter: 0.03 });
}

/** A round shield facing the frame's +Z: rim, face and boss. */
function shield(kit: Kit, radius: number, face: string): void {
  const s = kit.segments + 2;
  kit.cylinder(radius, radius, 0.05, 0, 0, 0, PAINT.iron, { rot: [Math.PI / 2, 0, 0], segments: s });
  kit.cylinder(radius * 0.86, radius * 0.86, 0.05, 0, 0, 0.02, face, { rot: [Math.PI / 2, 0, 0], segments: s });
  kit.cylinder(radius * 0.26, radius * 0.3, 0.07, 0, 0, 0.04, PAINT.steel, { rot: [Math.PI / 2, 0, 0], segments: s });
}

// ---------- the Tavern ----------

/**
 * A small two-storey inn: a stone plinth, plaster walls with dark timber
 * framing, a jettied upper floor, a steep tiled roof with its gable to the
 * camera, a chimney, warm windows on every side and a hanging sign on the
 * west side, the one the camera sees from the middle of the map.
 */
function buildTavern(kit: Kit): Built {
  const z0 = -0.15;
  const ground = { w: 3.0, d: 2.6, y0: 0.32, y1: 1.56 };
  const upper = { w: 3.24, d: 2.84, y0: 1.7, y1: 2.62 };
  const gx = ground.w / 2;
  const gzN = z0 - ground.d / 2;
  const gzS = z0 + ground.d / 2;
  const ux = upper.w / 2;
  const uzS = z0 + upper.d / 2;

  // Flagstones before the door, the plinth and the ground floor.
  for (const [x, z, w] of [[-0.32, 1.62, 0.56], [0.3, 1.66, 0.6], [0.02, 1.28, 1.2]] as const) kit.block(w, 0.05, 0.42, x, -0.02, z, PAINT.flag, { jitter: 0.1 });
  kit.block(ground.w + 0.32, ground.y0 + 0.06, ground.d + 0.32, 0, -0.06, z0, PAINT.stone);
  kit.block(ground.w + 0.4, 0.06, ground.d + 0.4, 0, ground.y0 - 0.04, z0, PAINT.stoneDark, { jitter: 0.02 });
  kit.block(ground.w, ground.y1 - ground.y0, ground.d, 0, ground.y0, z0, PAINT.plaster, { jitter: 0.02 });
  // Corner posts and the jetty beam.
  for (const x of [-gx, gx]) for (const z of [gzN, gzS]) kit.block(0.18, ground.y1 - ground.y0, 0.18, x, ground.y0, z, PAINT.timber);
  kit.block(ground.w + 0.38, upper.y0 - ground.y1, ground.d + 0.38, 0, ground.y1, z0, PAINT.timber, { jitter: 0.02 });
  // Ground floor front: door with a lit pane, a lantern, two windows, posts between.
  kit.frame(0, 0, gzS, 0, () => {
    kit.block(0.92, 1.12, 0.06, 0, ground.y0, 0.03, PAINT.timber, { jitter: 0.02 });
    kit.block(0.7, 1.0, 0.05, 0, ground.y0, 0.07, PAINT.wood);
    kit.box(0.22, 0.2, 0.02, 0, ground.y0 + 0.72, 0.1, GLOW.windowDim, { layer: 'glow' });
    for (const x of [-0.62, 0.62]) kit.block(0.12, ground.y1 - ground.y0, 0.06, x, ground.y0, 0.03, PAINT.timber);
    kit.frame(-1.06, 1.02, 0, 0, () => windowPane(kit, 0.5, 0.46, GLOW.window, PAINT.timber));
    kit.frame(1.06, 1.02, 0, 0, () => windowPane(kit, 0.5, 0.46, GLOW.window, PAINT.timber));
    // Lantern on an iron arm beside the door.
    kit.box(0.04, 0.04, 0.24, 0.62, 1.42, 0.14, PAINT.iron, { jitter: 0 });
    kit.box(0.15, 0.2, 0.15, 0.62, 1.28, 0.26, GLOW.window, { layer: 'glow' });
    kit.box(0.21, 0.05, 0.21, 0.62, 1.405, 0.26, PAINT.iron, { jitter: 0 });
  });
  // Ground floor sides: one window each.
  kit.frame(-gx, 0, z0, -Math.PI / 2, () => kit.frame(0.1, 1.02, 0, 0, () => windowPane(kit, 0.5, 0.46, GLOW.window, PAINT.timber)));
  kit.frame(gx, 0, z0, Math.PI / 2, () => kit.frame(-0.1, 1.02, 0, 0, () => windowPane(kit, 0.5, 0.46, GLOW.window, PAINT.timber)));

  // Upper floor: plaster, corner posts, a top plate, and framing on the front.
  kit.block(upper.w, upper.y1 - upper.y0, upper.d, 0, upper.y0, z0, PAINT.plaster, { jitter: 0.02 });
  for (const x of [-ux, ux]) for (const z of [z0 - upper.d / 2, uzS]) kit.block(0.16, upper.y1 - upper.y0, 0.16, x, upper.y0, z, PAINT.timber);
  kit.block(upper.w + 0.1, 0.1, upper.d + 0.1, 0, upper.y1, z0, PAINT.timber, { jitter: 0.02 });
  const uh = upper.y1 - upper.y0;
  kit.frame(0, upper.y0, uzS, 0, () => {
    for (const x of [-0.34, 0.34]) kit.block(0.12, uh, 0.06, x, 0, 0.03, PAINT.timber);
    kit.strut(-0.34, 0.04, 0.34, uh - 0.04, 0.1, 0.05, 0.035, PAINT.timber);
    kit.strut(-0.34, uh - 0.04, 0.34, 0.04, 0.1, 0.05, 0.04, PAINT.timber);
    kit.frame(-0.98, 0.5, 0, 0, () => windowPane(kit, 0.46, 0.42, GLOW.window, PAINT.timber));
    kit.frame(0.98, 0.5, 0, 0, () => windowPane(kit, 0.46, 0.42, GLOW.window, PAINT.timber));
  });
  for (const side of [-1, 1]) {
    kit.frame(side * ux, upper.y0, z0, (side * Math.PI) / 2, () => {
      kit.block(0.12, uh, 0.06, -side * 0.55, 0, 0.03, PAINT.timber);
      kit.strut(-side * 0.55, 0.04, -side * 1.3, uh - 0.04, 0.1, 0.05, 0.035, PAINT.timber);
      kit.frame(side * 0.55, 0.5, 0, 0, () => windowPane(kit, 0.44, 0.4, GLOW.window, PAINT.timber));
    });
  }

  // The roof, gable to the front.
  const roofTop = upper.y1 + 0.1;
  const span = ux + 0.26;
  const rise = 1.5;
  const eaveY = roofTop - (span - ux) * (rise / span);
  let ridgeY = 0;
  kit.frame(0, 0, z0, 0, () => {
    ridgeY = gableRoof(kit, {
      span,
      rise,
      length: upper.d + 0.5,
      eaveY,
      wallHalf: ux,
      wallDepth: upper.d,
      courses: 3,
      thickness: 0.14,
      roof: PAINT.tiles,
      trim: PAINT.timber,
      gable: PAINT.plaster,
    }).ridgeY;
  });
  // Front gable: collar beam, king post and a small round window.
  kit.frame(0, 0, uzS, 0, () => {
    kit.box(1.9, 0.1, 0.06, 0, roofTop + 0.42, 0.03, PAINT.timber);
    kit.block(0.1, 0.42, 0.06, 0, roofTop, 0.03, PAINT.timber);
    kit.cylinder(0.2, 0.2, 0.06, 0, roofTop + 0.86, 0.03, PAINT.timber, { rot: [Math.PI / 2, 0, 0], segments: kit.segments + 2 });
    kit.cylinder(0.14, 0.14, 0.02, 0, roofTop + 0.86, 0.07, GLOW.window, { rot: [Math.PI / 2, 0, 0], segments: kit.segments + 2, layer: 'glow' });
  });
  // Chimney through the east slope, towards the back.
  const chimneyTop = ridgeY + 0.35;
  kit.block(0.52, chimneyTop - 1.9, 0.52, 1.0, 1.9, z0 - 0.75, PAINT.stone);
  kit.block(0.64, 0.12, 0.64, 1.0, chimneyTop, z0 - 0.75, PAINT.stoneDark, { jitter: 0.02 });
  kit.block(0.34, 0.02, 0.34, 1.0, chimneyTop + 0.11, z0 - 0.75, PAINT.ember, { jitter: 0 });

  // The sign: an iron arm from the west wall, a board facing the camera with a gold tankard.
  const signZ = z0 + upper.d / 2 - 0.42;
  kit.box(0.82, 0.06, 0.06, -ux - 0.38, upper.y1 - 0.12, signZ, PAINT.iron, { jitter: 0 });
  kit.strut(-ux - 0.02, upper.y0 + 0.1, -ux - 0.5, upper.y1 - 0.14, 0.05, 0.05, signZ, PAINT.iron, { jitter: 0 });
  kit.frame(-ux - 0.5, upper.y1 - 0.8, signZ, 0, () => {
    for (const x of [-0.24, 0.24]) kit.box(0.03, 0.18, 0.03, x, 0.58, 0, PAINT.iron, { jitter: 0 });
    kit.box(0.74, 0.5, 0.07, 0, 0.24, 0, PAINT.timber, { jitter: 0 });
    kit.box(0.64, 0.4, 0.05, 0, 0.24, 0.02, PAINT.woodLight, { jitter: 0 });
    kit.box(0.17, 0.22, 0.04, -0.03, 0.22, 0.06, PAINT.gold, { jitter: 0 });
    kit.box(0.2, 0.06, 0.04, -0.03, 0.355, 0.06, '#e8dcc0', { jitter: 0 });
    kit.box(0.06, 0.13, 0.04, 0.1, 0.22, 0.06, PAINT.gold, { jitter: 0 });
  });

  // Barrels beside the door.
  for (const [x, z] of [[1.42, 1.46], [1.02, 1.7]] as const) {
    kit.cylinder(0.2, 0.2, 0.5, x, 0, z, PAINT.wood);
    for (const y of [0.1, 0.36]) kit.cylinder(0.215, 0.215, 0.05, x, y, z, PAINT.iron, { jitter: 0 });
  }

  // Warm light on the ground below the front windows and the door.
  kit.pool(0.7, 0, 0.04, gzS + 0.4, lit('#ffa04a', 0.28), 1.3);
  return { top: chimneyTop + 0.15, smoke: { x: 1.0, y: chimneyTop + 0.2, z: z0 - 0.75, color: '#aaa5a2' } };
}

// ---------- the Armoury ----------

/**
 * A stone smithy: a squat stone workshop under a stepped, hipped slate roof,
 * a big chimney on its west side, a glowing forge mouth built out from its
 * front wall, and a flagged yard to the east with an anvil, a weapon rack and
 * shields. It sits just south of a lawn, so it stays low and its chimney
 * stands in the middle of its depth: a hero on the lawn behind keeps her feet
 * in view.
 */
function buildArmoury(kit: Kit): Built {
  // Flagged yard over most of the footprint.
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      kit.block(1.12, 0.07, 1.12, -1.2 + i * 1.2, -0.02, -1.2 + j * 1.2, PAINT.flag, { jitter: 0.1 });
    }
  }
  const body = { x: -0.6, z: -0.6, w: 2.3, d: 2.0, y0: 0.05, y1: 1.4 };
  const bx0 = body.x - body.w / 2;
  const bx1 = body.x + body.w / 2;
  const bzS = body.z + body.d / 2;
  kit.block(body.w + 0.14, 0.3, body.d + 0.14, body.x, body.y0 - 0.04, body.z, PAINT.stoneDark);
  kit.block(body.w, body.y1 - body.y0, body.d, body.x, body.y0, body.z, PAINT.stoneWarm, { jitter: 0.03 });
  kit.block(body.w + 0.05, 0.06, body.d + 0.05, body.x, 0.78, body.z, PAINT.stoneDark, { jitter: 0.02 });
  // Quoins: alternating blocks up the front corners.
  for (const x of [bx0, bx1]) {
    for (let k = 0; k < 4; k++) {
      const long = k % 2 === 0;
      kit.block(long ? 0.44 : 0.26, 0.26, 0.12, x - Math.sign(x - body.x) * (long ? 0.16 : 0.07), body.y0 + 0.24 + k * 0.28, bzS + 0.01, PAINT.stone, { jitter: 0.1 });
    }
  }
  // Hipped slate roof in three stepped tiers: its four slopes catch the sun differently from every side.
  const roof = { w: body.w + 0.44, d: body.d + 0.44, rise: 1.15, tiers: 3 };
  for (let i = 0; i < roof.tiers; i++) {
    const f0 = i / roof.tiers;
    const f1 = (i + 1) / roof.tiers;
    const lip = 0.06;
    const in0 = (f0 * roof.d) / 2 - lip;
    const in1 = Math.min((f1 * roof.d) / 2, roof.d / 2 - 0.03);
    kit.frustum(roof.w - 2 * in0, roof.d - 2 * in0, roof.w - 2 * in1, roof.d - 2 * in1, (roof.rise / roof.tiers) * 1.02, body.x, body.y1 + f0 * roof.rise, body.z, PAINT.slate, { jitter: 0.06 });
  }
  const ridgeY = body.y1 + roof.rise;
  kit.box(roof.w - roof.d + 0.24, 0.12, 0.2, body.x, ridgeY + 0.02, body.z, PAINT.iron, { jitter: 0 });
  // Chimney on the west side, as tall as the roof allows.
  const chimney = { x: bx0 + 0.05, z: body.z - 0.05, top: ridgeY + 0.6 };
  kit.block(0.74, chimney.top - body.y0, 0.74, chimney.x, body.y0, chimney.z, PAINT.stone, { jitter: 0.04 });
  kit.block(0.6, 0.06, 0.78, chimney.x, 1.0, chimney.z, PAINT.stoneDark, { jitter: 0.02 });
  kit.block(0.88, 0.14, 0.88, chimney.x, chimney.top, chimney.z, PAINT.stoneDark, { jitter: 0.02 });
  kit.block(0.46, 0.02, 0.46, chimney.x, chimney.top + 0.13, chimney.z, PAINT.ember, { jitter: 0 });
  // The forge: a stone hearth built out from the front wall, its arched mouth glowing.
  kit.frame(body.x - 0.15, body.y0, bzS, 0, () => {
    kit.block(1.34, 1.18, 0.42, 0, 0, 0.21, PAINT.stone, { jitter: 0.03 });
    kit.block(1.5, 0.16, 0.52, 0, 1.18, 0.21, PAINT.stoneDark, { jitter: 0.02 });
    const mouth = { w: 0.78, y: 0.6, r: 0.39 };
    kit.box(mouth.w, mouth.y - 0.16, 0.02, 0, (mouth.y + 0.16) / 2, 0.43, GLOW.forge, { layer: 'glow' });
    kit.cylinder(mouth.r, mouth.r, 0.02, 0, mouth.y, 0.43, GLOW.forge, { rot: [Math.PI / 2, 0, 0], segments: kit.segments + 5, layer: 'glow' });
    kit.box(0.56, 0.18, 0.02, 0, 0.27, 0.445, GLOW.forgeCore, { layer: 'glow' });
    // Arch stones round the mouth, jambs and a dark hearth step.
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI;
      kit.box(0.16, 0.15, 0.08, Math.cos(a) * 0.49, mouth.y + Math.sin(a) * 0.49, 0.44, PAINT.stoneDark, { rot: [0, 0, a], jitter: 0.12 });
    }
    for (const x of [-0.49, 0.49]) kit.block(0.15, mouth.y, 0.08, x, 0, 0.44, PAINT.stoneDark, { jitter: 0.06 });
    kit.block(0.98, 0.16, 0.14, 0, 0, 0.47, PAINT.stoneDark, { jitter: 0.02 });
  });
  // A round shield on the wall beside the forge.
  kit.frame(bx1 - 0.3, 0.86, bzS + 0.02, 0, () => shield(kit, 0.28, PAINT.shieldBlue));

  // Anvil on a stump, in front of the forge.
  kit.cylinder(0.27, 0.31, 0.36, 0.92, 0, 1.08, PAINT.wood);
  kit.frame(0.92, 0.36, 1.08, -0.25, () => {
    kit.block(0.32, 0.12, 0.26, 0, 0, 0, PAINT.iron);
    kit.block(0.17, 0.14, 0.15, 0, 0.12, 0, PAINT.iron);
    kit.block(0.64, 0.15, 0.28, -0.03, 0.26, 0, PAINT.iron);
    kit.cylinder(0, 0.11, 0.3, 0.29, 0.335, 0, PAINT.iron, { rot: [0, 0, -Math.PI / 2], segments: 6 });
    // The hammer resting on the face.
    kit.box(0.36, 0.045, 0.045, -0.05, 0.435, 0.05, PAINT.woodLight, { rot: [0, 0.5, 0] });
    kit.box(0.09, 0.09, 0.14, 0.11, 0.455, -0.04, PAINT.steel, { rot: [0, 0.5, 0] });
  });
  // Water barrel for quenching.
  kit.cylinder(0.23, 0.23, 0.52, 1.64, 0, 1.3, PAINT.wood);
  kit.cylinder(0.19, 0.19, 0.02, 1.64, 0.5, 1.3, '#2d4453', { jitter: 0 });
  for (const y of [0.1, 0.38]) kit.cylinder(0.245, 0.245, 0.05, 1.64, y, 1.3, PAINT.iron, { jitter: 0 });

  // Weapon rack in the yard, facing the camera: three swords, a spear, and a shield leaning on it.
  const rack = { x: 1.12, z: -0.5 };
  kit.frame(rack.x, 0, rack.z, 0, () => {
    for (const x of [-0.62, 0.62]) kit.block(0.11, 1.25, 0.11, x, 0, 0, PAINT.timber);
    kit.box(1.38, 0.09, 0.11, 0, 1.1, 0, PAINT.timber);
    kit.box(1.38, 0.09, 0.11, 0, 0.34, 0, PAINT.timber);
    for (const [i, x] of [-0.36, -0.1, 0.16].entries()) {
      kit.frame(x, 0.05, 0.12, 0, () => {
        const tilt: Rotation = [-0.14, 0, (i - 1) * 0.05];
        kit.box(0.12, 0.9, 0.03, 0, 0.72, 0, PAINT.steel, { rot: tilt, jitter: 0.04 });
        kit.box(0.3, 0.06, 0.07, 0, 0.26, -0.03, PAINT.iron, { rot: tilt });
        kit.box(0.05, 0.22, 0.05, 0, 0.12, -0.02, PAINT.timber, { rot: tilt });
      });
    }
    kit.box(0.05, 1.8, 0.05, 0.4, 0.9, 0.1, PAINT.woodLight, { rot: [-0.1, 0, 0] });
    kit.cylinder(0, 0.08, 0.28, 0.4, 1.78, -0.08, PAINT.steel, { segments: 4, rot: [-0.1, 0, 0] });
  });
  kit.frame(rack.x + 0.66, 0.4, rack.z + 0.36, -0.4, () => shield(kit, 0.3, PAINT.shieldRed));

  // Forge light spilling over the flags.
  kit.pool(0.8, body.x - 0.15, 0.08, bzS + 0.75, lit('#ff7a2a', 0.6), 1.3);
  return { top: chimney.top + 0.2, smoke: { x: chimney.x, y: chimney.top + 0.2, z: chimney.z, color: '#7b7674' } };
}

// ---------- the Portal ----------

/**
 * A ring of stone blocks on a stepped octagonal dais, with a disc of swirling
 * rift light in its eye (the colours of the rift the enemies come from),
 * glowing runes on the blocks and two small crystal posts in front. The ring
 * leans back towards the north, so the disc faces the tilted camera instead of
 * showing as a thin ellipse. It stands a little south of the middle so it hides
 * less of the road behind it.
 */
function buildPortal(kit: Kit): Built & { disc: DiscPlacement } {
  const s = 8;
  const octagon = Math.PI / 8;
  kit.cylinder(1.62, 1.7, 0.2, 0, -0.04, 0.05, PAINT.portalStoneDark, { segments: s, rot: [0, octagon, 0] });
  kit.cylinder(1.26, 1.32, 0.2, 0, 0.16, 0.05, PAINT.portalStoneDark, { segments: s, rot: [0, octagon, 0], jitter: 0.1 });
  const daisTop = 0.36;
  const ring = { z: 0.32, outer: 1.42, inner: 1.02, depth: 0.42, blocks: 12, lean: 0.38 };
  const centre = ring.outer - 0.04;
  const mid = (ring.outer + ring.inner) / 2;
  const thick = ring.outer - ring.inner;
  // The ring, built in its own frame: origin where it meets the dais, leaning back about X.
  kit.frame(0, daisTop, ring.z, [-ring.lean, 0, 0], () => {
    for (let k = 0; k < ring.blocks; k++) {
      const a = -Math.PI / 2 + (k / ring.blocks) * Math.PI * 2;
      const x = Math.cos(a) * mid;
      const y = centre + Math.sin(a) * mid;
      const width = ((2 * Math.PI * mid) / ring.blocks) * 1.02;
      const key = k === ring.blocks / 2;
      kit.box(key ? width * 1.15 : width, key ? thick + 0.18 : thick, key ? ring.depth + 0.12 : ring.depth, x, y, 0, k % 2 ? PAINT.portalStone : PAINT.portalStoneLight, {
        rot: [0, 0, a + Math.PI / 2],
        jitter: 0.06,
      });
      // A rune cut into every other block, glowing.
      if (k % 2 === 1) {
        kit.box(0.13, 0.13, 0.02, Math.cos(a) * mid, centre + Math.sin(a) * mid, ring.depth / 2 + 0.01, GLOW.riftPink, {
          rot: [0, 0, a + Math.PI / 4],
          layer: 'glow',
        });
      }
    }
  });
  // Feet where the ring meets the dais, and a sill under it.
  for (const side of [-1, 1]) {
    kit.block(0.6, 0.44, ring.depth + 0.22, side * 0.66, daisTop, ring.z, PAINT.portalStone, { jitter: 0.05 });
    kit.block(0.46, 0.1, ring.depth + 0.1, side * 0.66, daisTop + 0.44, ring.z, PAINT.portalStoneLight, { jitter: 0.05 });
  }
  // Two short crystal posts at the front corners of the dais.
  for (const side of [-1, 1]) {
    kit.frame(side * 1.0, daisTop, 0.92, 0, () => {
      kit.cylinder(0.12, 0.16, 0.4, 0, 0, 0, PAINT.portalStone, { segments: 6 });
      kit.add(new OctahedronGeometry(0.15).scale(0.8, 1.6, 0.8), 0, 0.62, 0, GLOW.rift, { layer: 'glow' });
    });
  }
  // A step at the front of the dais.
  kit.block(1.1, 0.16, 0.32, 0, -0.04, 1.74, PAINT.portalStoneDark, { jitter: 0.04 });
  // Rift light on the dais in front of the disc.
  kit.pool(0.75, 0, daisTop + 0.01, ring.z + 0.65, lit('#c060ff', 0.25), 1.4);
  const lean = ring.lean;
  return {
    top: daisTop + (centre + ring.outer) * Math.cos(lean) + 0.2,
    disc: { y: daisTop + centre * Math.cos(lean), z: ring.z - centre * Math.sin(lean), radius: ring.inner + 0.06, lean },
  };
}

// ---------- textures ----------

/** Painted grain for every solid part: soft blotches and fine speckle, near white so the vertex colour leads. */
export function grainSurface(size: number): SurfaceMaps {
  return bakeSurface(size, 2.5, true, false, (u, v, out) => {
    const broad = fbm(u, v, 3, 701, 3);
    const fine = fbm(u, v, 24, 702, 3);
    const speck = fbm(u, v, 96, 703, 2);
    const tone = 0.83 + 0.1 * broad + 0.07 * fine + 0.05 * speck;
    out.r = tone;
    out.g = tone;
    out.b = tone * 0.98;
    out.height = 0.5 * fine + 0.3 * speck + 0.2 * broad;
    out.rough = 0.82 + 0.14 * speck;
  });
}

function canvasTexture(size: number, shade: (u: number, v: number) => readonly [number, number, number, number]): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  const to8 = (x: number): number => Math.round(Math.min(1, Math.max(0, x)) * 255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = shade((x + 0.5) / size, (y + 0.5) / size);
      const i = (y * size + x) * 4;
      image.data[i] = to8(r);
      image.data[i + 1] = to8(g);
      image.data[i + 2] = to8(b);
      image.data[i + 3] = to8(a);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The portal's rift light: three spiral arms of violet and pink round a bright eye, brighter again at the rim. */
function swirlTexture(size: number): CanvasTexture {
  return canvasTexture(size, (u, v) => {
    const dx = u * 2 - 1;
    const dy = v * 2 - 1;
    const r = Math.min(1, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx) / (Math.PI * 2) + 0.5;
    const arms = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (a * 3 + 1.8 * r));
    const n = fbm((a * 2 + r * 0.9) % 1, r, 5, 711, 3);
    const t = Math.min(1, Math.max(0, 0.55 * arms + 0.75 * (n - 0.3)));
    const eye = Math.exp(-r * r * 9);
    const rim = smoothstep(0.72, 0.98, r);
    const deep = [0.13, 0.02, 0.26];
    const violet = [0.6, 0.22, 0.95];
    const pink = [1.0, 0.45, 0.85];
    const out = [0, 0, 0];
    for (let c = 0; c < 3; c++) {
      let x = mix(deep[c]!, violet[c]!, smoothstep(0.1, 0.6, t));
      x = mix(x, pink[c]!, smoothstep(0.55, 0.95, t) * 0.8 + rim * 0.5);
      out[c] = mix(x, c === 1 ? 0.88 : 1, eye);
    }
    return [out[0]!, out[1]!, out[2]!, 1];
  });
}

/**
 * Soft light round the footprint, for additive drawing under an open building: a line just inside the
 * footprint that falls off on both sides, a wider halo outside it, and a faint wash inside. Never a flat
 * band.
 */
function footprintGlowTexture(size: number, inset: number): CanvasTexture {
  return canvasTexture(size, (u, v) => {
    const qx = Math.abs(u - 0.5) * 2;
    const qy = Math.abs(v - 0.5) * 2;
    const corner = 0.2;
    const ex = Math.max(qx - (inset - corner), 0);
    const ey = Math.max(qy - (inset - corner), 0);
    const d = Math.hypot(ex, ey) + Math.min(Math.max(qx - (inset - corner), qy - (inset - corner)), 0) - corner;
    const line = 0.75 * Math.exp(-((d / 0.05) ** 2));
    const halo = 0.3 * Math.exp(-Math.abs(d) / 0.07);
    const wash = d < 0 ? 0.14 * Math.exp(d / 0.25) : 0;
    const l = Math.min(1, line + halo + wash) * (1 - smoothstep(0.9, 1, Math.max(qx, qy)));
    return [l, l, l, 1];
  });
}

// ---------- materials ----------

/**
 * The solid material of one building. While the building is highlighted its
 * light is lifted and warmed a little: a multiplier, so dark roofs keep their
 * colour instead of washing out, and hover and open need no extra pass.
 */
export function solidMaterial(grain: SurfaceMaps, relief: boolean, highlight: { value: number }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    map: grain.map,
    normalMap: relief ? grain.normalMap : null,
    normalScale: new Vector2(0.5, 0.5),
    roughnessMap: grain.roughnessMap,
    roughness: 1,
    metalness: 0,
    vertexColors: true,
  });
  const lift = HIGHLIGHT_LIFT.map((k) => k.toFixed(3)).join(', ');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHighlight = highlight;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uHighlight;')
      .replace('#include <opaque_fragment>', `outgoingLight *= 1.0 + uHighlight * vec3(${lift});\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'riftward-building';
  return material;
}

// ---------- the views ----------

interface Building {
  id: BuildingId;
  root: Group;
  top: number;
  pickables: Mesh[];
  highlight: { value: number };
  level: number;
  glow: MeshBasicMaterial;
  pools: MeshBasicMaterial | null;
  ring: Mesh;
  ringMaterial: MeshBasicMaterial;
  /** How strongly this building's lights flicker, and how fast. */
  flicker: { amount: number; speed: number };
  disc: Mesh[];
}

export function createBuildings(specs: BuildingSpec[], toWorld: (col: number, row: number) => Vector3, quality: 'low' | 'high'): BuildingViews {
  const tier = QUALITY[quality];
  const started = performance.now();
  const group = new Group();
  group.name = 'buildings';
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };

  const grain = grainSurface(tier.grain);
  for (const texture of [grain.map, grain.normalMap, grain.roughnessMap]) {
    texture.anisotropy = quality === 'high' ? 4 : 1;
    own(texture);
  }
  const poolTexture = own(glowTexture(64));
  const ringTexture = own(footprintGlowTexture(quality === 'high' ? 256 : 128, 0.8));
  const ringGeometry = own(new PlaneGeometry(FOOTPRINT * 1.2, FOOTPRINT * 1.2).rotateX(-Math.PI / 2));
  let swirl: Texture | null = null;
  const highlightColor = new Color(HIGHLIGHT_COLOR);

  const buildings = new Map<BuildingId, Building>();
  const chimneys: { root: Group; scale: number; x: number; y: number; z: number; color: string; at: Vector3 }[] = [];
  let meshes = 0;
  let triangles = 0;
  const addMesh = (root: Group, mesh: Mesh): Mesh => {
    root.add(mesh);
    meshes++;
    const geometry = mesh.geometry;
    triangles += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
    return mesh;
  };

  for (const spec of specs) {
    if (buildings.has(spec.id)) throw new Error(`buildings: ${spec.id} is placed twice`);
    const kit = new Kit(tier.segments, spec.id.length * 31 + spec.col * 7 + spec.row);
    let discAt: DiscPlacement | null = null;
    let built: Built;
    if (spec.id === 'tavern') built = buildTavern(kit);
    else if (spec.id === 'armoury') built = buildArmoury(kit);
    else {
      const portal = buildPortal(kit);
      built = portal;
      discAt = portal.disc;
    }
    const top = built.top;

    const root = new Group();
    root.name = spec.id;
    const centre = toWorld(spec.col + spec.cols / 2, spec.row + spec.rows / 2);
    root.position.set(centre.x, GROUND_HEIGHT, centre.z);
    // Modelled on a 2 by 2 footprint; another size scales it to fit.
    const scale = (Math.min(spec.cols, spec.rows) * CELL) / FOOTPRINT;
    root.scale.setScalar(scale);
    group.add(root);

    const highlight = { value: 0 };
    const pickables: Mesh[] = [];
    const solidGeometry = kit.build('solid');
    if (solidGeometry) {
      const solid = addMesh(root, new Mesh(own(solidGeometry), own(solidMaterial(grain, tier.relief, highlight))));
      solid.castShadow = solid.receiveShadow = true;
      pickables.push(solid);
    }
    const glow = own(new MeshBasicMaterial({ vertexColors: true }));
    const glowGeometry = kit.build('glow');
    if (glowGeometry) pickables.push(addMesh(root, new Mesh(own(glowGeometry), glow)));
    let pools: MeshBasicMaterial | null = null;
    const poolGeometry = kit.build('pool');
    if (poolGeometry) {
      pools = own(
        new MeshBasicMaterial({ map: poolTexture, vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }),
      );
      const mesh = addMesh(root, new Mesh(own(poolGeometry), pools));
      mesh.renderOrder = 1;
    }
    const disc: Mesh[] = [];
    if (discAt) {
      swirl ??= own(swirlTexture(tier.swirl));
      const discGeometry = own(new CircleGeometry(discAt.radius, quality === 'high' ? 40 : 24));
      const base = addMesh(root, new Mesh(discGeometry, own(new MeshBasicMaterial({ map: swirl, color: new Color(1.25, 1.25, 1.25), side: DoubleSide }))));
      base.position.set(0, discAt.y, discAt.z);
      base.rotation.x = -discAt.lean;
      disc.push(base);
      pickables.push(base);
      if (tier.discLayers > 1) {
        // A second, mirrored layer turning the other way, added on top: the arms seem to flow inwards.
        const overlay = addMesh(
          root,
          new Mesh(
            discGeometry,
            own(new MeshBasicMaterial({ map: swirl, color: new Color('#e070e0').multiplyScalar(0.28), blending: AdditiveBlending, transparent: true, depthWrite: false })),
          ),
        );
        overlay.position.set(0, discAt.y + 0.012 * Math.sin(discAt.lean), discAt.z + 0.012 * Math.cos(discAt.lean));
        overlay.rotation.x = -discAt.lean;
        overlay.scale.set(-1, 1, 1);
        overlay.renderOrder = 1;
        disc.push(overlay);
      }
    }
    const ringMaterial = own(
      new MeshBasicMaterial({ map: ringTexture, color: new Color(0, 0, 0), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }),
    );
    const ring = new Mesh(ringGeometry, ringMaterial);
    ring.position.y = 0.03;
    ring.renderOrder = 1;
    ring.visible = false;
    root.add(ring);

    for (const mesh of pickables) mesh.userData.buildingId = spec.id;
    if (built.smoke) chimneys.push({ root, scale, ...built.smoke, at: new Vector3() });
    buildings.set(spec.id, {
      id: spec.id,
      root,
      top: top * scale,
      pickables,
      highlight,
      level: 0,
      glow,
      pools,
      ring,
      ringMaterial,
      flicker: spec.id === 'armoury' ? { amount: 0.14, speed: 9 } : spec.id === 'tavern' ? { amount: 0.05, speed: 3 } : { amount: 0.08, speed: 2 },
      disc,
    });
  }
  group.updateMatrixWorld(true);

  // Chimney smoke: round puffs that swell as they rise and drift east, then shrink away. Opaque and lit
  // like the rest, so it needs no sorting; one instanced draw for every chimney.
  const puffs = tier.puffs;
  const smoke = new InstancedMesh(
    own(new IcosahedronGeometry(1, 0)),
    own(new MeshStandardMaterial({ flatShading: true, roughness: 1, metalness: 0 })),
    Math.max(1, chimneys.length * puffs),
  );
  smoke.frustumCulled = false; // the puffs move; the bounding sphere would be stale
  smoke.count = chimneys.length * puffs;
  chimneys.forEach((c, i) => {
    c.root.localToWorld(c.at.set(c.x, c.y, c.z));
    const tone = new Color(c.color);
    for (let k = 0; k < puffs; k++) smoke.setColorAt(i * puffs + k, tone);
  });
  if (chimneys.length > 0) {
    group.add(smoke);
    meshes++;
    triangles += smoke.count * 20;
  }
  const puffMatrix = new Matrix4();
  const puffAt = new Vector3();
  const puffScale = new Vector3();
  const puffTurn = new Quaternion();

  if (import.meta.env.DEV) console.debug(`buildings built in ${Math.round(performance.now() - started)} ms (${quality}): ${meshes} meshes, ${triangles} triangles`);

  let hoverId: BuildingId | null = null;
  let openId: BuildingId | null = null;
  let clock = 0;
  const pickList: Mesh[] = [];
  for (const b of buildings.values()) pickList.push(...b.pickables);

  return {
    group,

    anchor(id) {
      const b = buildings.get(id);
      if (!b) throw new Error(`buildings: no ${id} on this map`);
      return new Vector3(b.root.position.x, b.root.position.y + b.top, b.root.position.z);
    },

    pick(raycaster) {
      const hit = raycaster.intersectObjects(pickList, false)[0];
      return (hit?.object.userData.buildingId as BuildingId | undefined) ?? null;
    },

    setHover(id) {
      hoverId = id;
    },

    setOpen(id) {
      openId = id;
    },

    update(dt) {
      clock += dt;
      const ease = Math.min(1, dt * HIGHLIGHT_EASE);
      for (const b of buildings.values()) {
        const target = b.id === openId ? OPEN_LEVEL : b.id === hoverId ? HOVER_LEVEL : 0;
        b.level += (target - b.level) * ease;
        if (Math.abs(target - b.level) < 0.001) b.level = target;
        b.highlight.value = b.level;
        // The ring under the footprint: faint while hovered, full once open.
        const ringLevel = b.level * b.level;
        b.ring.visible = ringLevel > 0.01;
        b.ringMaterial.color.copy(highlightColor).multiplyScalar(0.8 * ringLevel);
        // Fire and lamp light: two slow waves, so it never repeats visibly.
        const phase = clock * b.flicker.speed;
        const wave = 0.6 * Math.sin(phase) + 0.4 * Math.sin(phase * 2.3 + 1.7);
        const light = 1 + b.flicker.amount * wave + 0.12 * b.level;
        b.glow.color.setScalar(light);
        b.pools?.color.setScalar(light);
        const [base, overlay] = b.disc;
        if (base) {
          base.rotation.z += dt * 0.35;
          (base.material as MeshBasicMaterial).color.setScalar(1.25 + 0.08 * Math.sin(clock * 1.3) + 0.15 * b.level);
        }
        if (overlay) overlay.rotation.z -= dt * 0.6;
      }
      chimneys.forEach((c, i) => {
        for (let k = 0; k < puffs; k++) {
          const p = (clock * SMOKE.rate + k / puffs + i * 0.37) % 1;
          const swell = Math.sin(Math.PI * p) ** 0.7 * (0.55 + 0.75 * p);
          puffAt.set(c.at.x + (p * 0.55 + 0.05 * Math.sin(clock * 1.7 + k)) * c.scale, c.at.y + p * SMOKE.rise * c.scale, c.at.z - p * 0.2 * c.scale);
          puffTurn.setFromEuler(euler.set(k, clock * 0.4 + k * 2, 0));
          smoke.setMatrixAt(i * puffs + k, puffMatrix.compose(puffAt, puffTurn, puffScale.setScalar(SMOKE.size * swell * c.scale)));
        }
      });
      smoke.instanceMatrix.needsUpdate = true;
    },

    stats: { meshes, triangles },

    dispose() {
      group.removeFromParent();
      for (const resource of owned) resource.dispose();
      buildings.clear();
    },
  };
}
