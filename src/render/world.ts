import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Fog,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  type Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import type { MapRuntime } from '@/sim';
import { CELL, GROUND_HEIGHT } from './layout';
import {
  fbm,
  grassSurface,
  hash,
  masonrySurface,
  mix,
  cellFrameTexture,
  PAD_SPILL,
  padLineTexture,
  padTintTexture,
  settSurface,
  smoothstep,
  type SurfaceMaps,
} from './procedural';

/**
 * The static battlefield: a floating island in the rift void. The ground is
 * flat. The enemy road is even grey setts at y = 0, edged by a low dark kerb.
 * Every cell of the map off the road and the buildings is ground a hero may
 * stand on: the same bright grass a kerb's lip higher, with no slots. The
 * island outside the map is the same turf worn dark and brown. A hero stands
 * on a pad in its own colour. Free cells are marked only with light, and only
 * while a hero is being placed.
 *
 * All geometry is generated from the map, so a new MapDef needs no art.
 * The world also owns the lights, the shadow frustum and the void backdrop.
 */
export interface World {
  /**
   * Per-frame update.
   * @param clock seconds since start, for slow animation
   * @param view where the camera looks; the shadow frustum follows it
   * @param placing true while the player is placing a hero: every free cell a hero may stand on shows
   * @param occupied tile keys (row * cols + col) that hold a hero, with that hero's pad: its colour
   *   (one shared object per colour, so its tint is cached) and how bright it is, 1 for a finished hero
   * @param hover the cell under the pointer, marked while placing: bright if a hero fits there, red if not
   */
  update(clock: number, view: WorldView, placing: boolean, occupied: ReadonlyMap<number, PadMark>, hover: { col: number; row: number } | null): void;
  dispose(): void;
}
/** One hero's pad: its colour and its brightness (below 1 while the Builder has not finished her). */
export interface PadMark {
  color: Color;
  bright: number;
}
export interface WorldView {
  readonly x: number;
  readonly z: number;
  /** Distance from the camera to the ground point it looks at. */
  readonly distance: number;
  readonly aspect: number;
}

/** Grass continues this many cells beyond the map before the island ends. */
const MARGIN = 5;
/** Kerb stones along the road: how far they reach into the grass and rise above it. About a ninth of a cell wide. */
const KERB = { width: 0.22, height: 0.07 };
/**
 * World units covered by one repeat of each texture. None is a multiple of CELL, so no pattern locks to the grid.
 * The road holds eight setts along each diagonal of a repeat, so a sett is half a unit: four to a cell.
 */
const REPEAT = { road: 5.7, grass: 7.3, wall: 1.7, cliff: 9.1 };
/** Shadow map resolution and texture filtering per quality tier. `low` is for software renderers. */
const QUALITY = { high: { shadowMap: 2048, anisotropy: 8 }, low: { shadowMap: 1024, anisotropy: 1 } };
/** From the ground towards the sun: front left of the camera, so faces are lit and shadows fall away from the viewer. */
const SUN_DIRECTION = new Vector3(-0.5, 1, 0.55).normalize();

const VOID = 0;
const GROUND = 1;
const BUILD = 2;
const PATH = 3;

type V3 = readonly [number, number, number];

/** Collects quads into one indexed geometry with normals, UVs and vertex colours. */
class Builder {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];

  vertex(p: V3, n: V3, u: number, v: number, shade: V3): number {
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.color.push(shade[0], shade[1], shade[2]);
    return this.position.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.index.push(a, b, c);
  }

  /**
   * Adds a quad from four corners given in order around its edge, in either
   * winding. It is turned to face `facing`. With `flat` the shading normal is
   * the true face normal instead of `facing`.
   */
  quad(corners: readonly [V3, V3, V3, V3], facing: V3, uvOf: (p: V3) => readonly [number, number], shades: readonly V3[], flat = false): void {
    const [a, b, c] = corners;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const turned = nx * facing[0] + ny * facing[1] + nz * facing[2] < 0;
    const order = turned ? [0, 3, 2, 1] : [0, 1, 2, 3];
    if (turned) { nx = -nx; ny = -ny; nz = -nz; }
    const length = Math.hypot(nx, ny, nz) || 1;
    const fl = Math.hypot(facing[0], facing[1], facing[2]) || 1;
    const n: V3 = flat ? [nx / length, ny / length, nz / length] : [facing[0] / fl, facing[1] / fl, facing[2] / fl];
    const ids = order.map((i) => {
      const p = corners[i]!;
      const [u, v] = uvOf(p);
      return this.vertex(p, n, u, v, shades[i] ?? shades[0]!);
    });
    this.index.push(ids[0]!, ids[1]!, ids[2]!, ids[0]!, ids[2]!, ids[3]!);
  }

  build(smooth = false): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    geometry.setIndex(this.index);
    if (smooth) geometry.computeVertexNormals();
    return geometry;
  }
}

const grey = (k: number): V3 => [k, k, k];
const UP: V3 = [0, 1, 0];
const SIDES = [
  { dc: -1, dr: 0 },
  { dc: 1, dr: 0 },
  { dc: 0, dr: -1 },
  { dc: 0, dr: 1 },
] as const;

function surfaceMaterial(maps: SurfaceMaps, options: { normalScale?: number; color?: string } = {}): MeshStandardMaterial {
  return new MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.roughnessMap,
    normalScale: new Vector2(options.normalScale ?? 1, options.normalScale ?? 1),
    color: options.color ?? '#ffffff',
    roughness: 1,
    metalness: 0,
    vertexColors: true,
  });
}

export function createWorld(scene: Scene, map: MapRuntime, quality: keyof typeof QUALITY = 'high'): World {
  const { shadowMap: SHADOW_MAP, anisotropy } = QUALITY[quality];
  const { cols, rows } = map.def;
  /** Cell coordinates (fractions allowed) to world X/Z. The map is centred on the origin. */
  const wx = (c: number): number => (c - cols / 2) * CELL;
  const wz = (r: number): number => (r - rows / 2) * CELL;
  const halfWidth = (cols * CELL) / 2;
  const halfDepth = (rows * CELL) / 2;

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(resource: T): T => {
    disposables.push(resource);
    return resource;
  };
  const trackMaps = (maps: SurfaceMaps): SurfaceMaps => {
    for (const texture of [maps.map, maps.normalMap, maps.roughnessMap, maps.emissiveMap]) {
      if (!texture) continue;
      texture.anisotropy = anisotropy;
      track(texture);
    }
    return maps;
  };

  // ---------- what each cell is ----------
  const kind = (c: number, r: number): number => {
    if (c >= 0 && r >= 0 && c < cols && r < rows) {
      const key = r * cols + c;
      return map.pathTiles.has(key) ? PATH : map.buildTiles.has(key) ? BUILD : GROUND;
    }
    if (c < -MARGIN || r < -MARGIN || c >= cols + MARGIN || r >= rows + MARGIN) return VOID;
    // Outside the map the island ends at an irregular coast.
    const dx = c < 0 ? -c - 0.5 : c >= cols ? c - cols + 0.5 : 0;
    const dz = r < 0 ? -r - 0.5 : r >= rows ? r - rows + 0.5 : 0;
    const reach = (MARGIN - 1) * (0.3 + 0.66 * fbm((c + 0.5) / 64, (r + 0.5) / 64, 9, 81, 3));
    return Math.hypot(dx, dz) < reach ? GROUND : VOID;
  };

  /** Height of the grass. Flat on the map, gently rolling towards the coast. */
  const groundY = (x: number, z: number): number => {
    const outside = Math.hypot(Math.max(0, Math.abs(x) - halfWidth), Math.max(0, Math.abs(z) - halfDepth));
    const ramp = smoothstep(1.5, 9, outside);
    return GROUND_HEIGHT + ramp * (fbm(x / 128, z / 128, 16, 83, 3) - 0.42) * 1.9;
  };

  // ---------- grass ----------
  // One vertex grid at half-cell spacing, shared between cells, so the coast can roll smoothly.
  const grass = new Builder();
  const gridCols = (cols + 2 * MARGIN) * 2 + 1;
  const gridRows = (rows + 2 * MARGIN) * 2 + 1;
  const gridIds = new Int32Array(gridCols * gridRows).fill(-1);
  const isStone = (c: number, r: number): boolean => kind(c, r) === PATH;
  const grassVertex = (gi: number, gj: number): number => {
    const slot = gj * gridCols + gi;
    if (gridIds[slot]! >= 0) return gridIds[slot]!;
    const cellC = -MARGIN + gi / 2;
    const cellR = -MARGIN + gj / 2;
    const x = wx(cellC);
    const z = wz(cellR);
    const macro = fbm(x / 200, z / 200, 22, 85, 3);
    const warm = fbm(x / 200, z / 200, 9, 86, 2);
    let r = mix(0.72, 1.12, macro) * mix(0.92, 1.1, warm);
    let g = mix(0.8, 1.06, macro);
    let b = mix(0.8, 0.94, macro) * mix(1.05, 0.88, warm);
    // The cells this vertex belongs to: one inside a cell, two on an edge, four on a corner.
    const c0 = Math.floor(cellC), r0 = Math.floor(cellR);
    const onC = gi % 2 === 0, onR = gj % 2 === 0;
    const around: (readonly [number, number])[] = [[c0, r0]];
    if (onC) around.push([c0 - 1, r0]);
    if (onR) around.push([c0, r0 - 1]);
    if (onC && onR) around.push([c0 - 1, r0 - 1]);
    // Lawn is fresh and bright; everything else is worn dark and brown. The two blend over half a cell.
    let lawn = 0;
    let turf = 0;
    for (const [c, rr] of around) {
      const k = kind(c, rr);
      if (k === BUILD) lawn++;
      if (k === BUILD || k === GROUND) turf++;
    }
    const fresh = turf > 0 ? lawn / turf : 0;
    r *= mix(0.62, 1.04, fresh);
    g *= mix(0.56, 1.08, fresh);
    b *= mix(0.5, 0.98, fresh);
    // A little shade where the grass meets the kerb.
    if (around.some(([c, rr]) => isStone(c, rr))) { r *= 0.9; g *= 0.88; b *= 0.86; }
    const id = grass.vertex([x, groundY(x, z), z], UP, x / REPEAT.grass, z / REPEAT.grass, [r, g, b]);
    gridIds[slot] = id;
    return id;
  };
  for (let r = -MARGIN; r < rows + MARGIN; r++) {
    for (let c = -MARGIN; c < cols + MARGIN; c++) {
      const here = kind(c, r);
      if (here !== GROUND && here !== BUILD) continue;
      const gi = (c + MARGIN) * 2;
      const gj = (r + MARGIN) * 2;
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 2; i++) {
          const a = grassVertex(gi + i, gj + j);
          const b = grassVertex(gi + i, gj + j + 1);
          const d = grassVertex(gi + i + 1, gj + j + 1);
          const e = grassVertex(gi + i + 1, gj + j);
          grass.triangle(a, b, d);
          grass.triangle(a, d, e);
        }
      }
    }
  }
  const grassMesh = new Mesh(track(grass.build(true)), track(surfaceMaterial(trackMaps(grassSurface(512)), { normalScale: 0.6 })));
  grassMesh.receiveShadow = true;
  scene.add(grassMesh);

  // ---------- road ----------
  const road = new Builder();
  const roadUv = (p: V3): readonly [number, number] => [p[0] / REPEAT.road, p[2] / REPEAT.road];
  /** Darkening of the road beside its kerb, 0.82 at the kerb to 1 in the open. */
  const roadShade = (c: number, r: number, fx: number, fz: number): V3 => {
    let nearest = 1;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dc === 0 && dr === 0) || kind(c + dc, r + dr) === PATH) continue;
        const ex = dc < 0 ? fx : dc > 0 ? 1 - fx : 0;
        const ez = dr < 0 ? fz : dr > 0 ? 1 - fz : 0;
        nearest = Math.min(nearest, Math.hypot(ex, ez));
      }
    }
    const x = wx(c + fx), z = wz(r + fz);
    const k = mix(0.82, 1, smoothstep(0, 0.3, nearest)) * mix(0.9, 1.08, fbm(x / 200, z / 200, 30, 87, 2));
    return grey(k);
  };
  const ROAD_SPLIT = 4;
  const roadCells = [...map.pathTiles].map((key) => [key % cols, Math.floor(key / cols)] as const);
  for (const [c, r] of roadCells) {
    for (let j = 0; j < ROAD_SPLIT; j++) {
      for (let i = 0; i < ROAD_SPLIT; i++) {
        const f0 = i / ROAD_SPLIT, f1 = (i + 1) / ROAD_SPLIT, g0 = j / ROAD_SPLIT, g1 = (j + 1) / ROAD_SPLIT;
        road.quad(
          [
            [wx(c + f0), 0, wz(r + g0)],
            [wx(c + f0), 0, wz(r + g1)],
            [wx(c + f1), 0, wz(r + g1)],
            [wx(c + f1), 0, wz(r + g0)],
          ],
          UP,
          roadUv,
          [roadShade(c, r, f0, g0), roadShade(c, r, f0, g1), roadShade(c, r, f1, g1), roadShade(c, r, f1, g0)],
        );
      }
    }
  }
  const roadMesh = new Mesh(track(road.build()), track(surfaceMaterial(trackMaps(settSurface(512)), { normalScale: 0.6 })));
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // ---------- kerbs ----------
  const walls = new Builder();
  const wallUv = (p: V3): readonly [number, number] => [(p[0] + p[2]) / REPEAT.wall, p[1] / REPEAT.wall];
  const kerbTopUv = (p: V3): readonly [number, number] => [p[0] / REPEAT.wall, p[2] / REPEAT.wall];
  const isRoad = (c: number, r: number): boolean => kind(c, r) === PATH;
  const kerbTop = GROUND_HEIGHT + KERB.height;
  for (const [c, r] of roadCells) {
    for (const side of SIDES) {
      if (isRoad(c + side.dc, r + side.dr) || kind(c + side.dc, r + side.dr) === VOID) continue;
      // The road edge runs from `a` to `b`; `out` points from the road into the grass.
      const x0 = wx(c), x1 = wx(c + 1), z0 = wz(r), z1 = wz(r + 1);
      const alongX = side.dr !== 0;
      const edge = alongX ? (side.dr < 0 ? z0 : z1) : side.dc < 0 ? x0 : x1;
      const out = alongX ? side.dr : side.dc;
      // The kerb runs on past each end of the edge to fill the corner, unless the road is there.
      const before = alongX ? isRoad(c - 1, r + side.dr) : isRoad(c + side.dc, r - 1);
      const after = alongX ? isRoad(c + 1, r + side.dr) : isRoad(c + side.dc, r + 1);
      const from = (alongX ? x0 : z0) - (before ? 0 : KERB.width);
      const to = (alongX ? x1 : z1) + (after ? 0 : KERB.width);
      const inner = edge;
      const outer = edge + out * KERB.width;
      /** A point given along the edge, across it and up. */
      const at = (along: number, across: number, y: number): V3 => (alongX ? [along, y, across] : [across, y, along]);
      const facing = (across: number, up: number): V3 => (alongX ? [0, up, across] : [across, up, 0]);
      const tone = 0.92 + 0.2 * hash(c * 4 + side.dc, r * 4 + side.dr, 111);
      const lit = grey(tone);
      const foot = grey(tone * 0.45);
      // Road wall, from the kerb top down to the road.
      walls.quad([at(from, inner, kerbTop), at(to, inner, kerbTop), at(to, inner, -0.02), at(from, inner, -0.02)], facing(-out, 0), wallUv, [lit, lit, foot, foot]);
      // Kerb: top, the side towards the grass, and both ends.
      walls.quad([at(from, inner, kerbTop), at(to, inner, kerbTop), at(to, outer, kerbTop), at(from, outer, kerbTop)], UP, kerbTopUv, [lit]);
      walls.quad([at(from, outer, kerbTop), at(to, outer, kerbTop), at(to, outer, GROUND_HEIGHT - 0.05), at(from, outer, GROUND_HEIGHT - 0.05)], facing(out, 0), wallUv, [lit, lit, foot, foot]);
      for (const [end, dir] of [[from, -1], [to, 1]] as const) {
        const endFacing: V3 = alongX ? [dir, 0, 0] : [0, 0, dir];
        walls.quad([at(end, inner, kerbTop), at(end, outer, kerbTop), at(end, outer, GROUND_HEIGHT - 0.05), at(end, inner, GROUND_HEIGHT - 0.05)], endFacing, wallUv, [lit, lit, foot, foot]);
      }
    }
  }
  const masonryMaps = trackMaps(masonrySurface(256));
  // Dark stone: the kerb is the outline that separates road from lawn.
  const wallMesh = new Mesh(track(walls.build()), track(surfaceMaterial(masonryMaps, { normalScale: 0.8, color: '#7b7c86' })));
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  scene.add(wallMesh);

  // ---------- cell marks ----------
  // One additive square per lawn cell, dark unless a hero is being placed.
  const tileKeys = [...map.buildTiles];
  const markGeometry = track(new PlaneGeometry(CELL, CELL));
  markGeometry.rotateX(-Math.PI / 2);
  const markMaterial = track(
    new MeshBasicMaterial({ map: track(cellFrameTexture()), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }),
  );
  const marks = new InstancedMesh(markGeometry, markMaterial, tileKeys.length);
  const matrix = new Matrix4();
  tileKeys.forEach((key, i) => {
    marks.setMatrixAt(i, matrix.makeTranslation(wx((key % cols) + 0.5), GROUND_HEIGHT + 0.03, wz(Math.floor(key / cols) + 0.5)));
    marks.setColorAt(i, new Color(0, 0, 0));
  });
  marks.instanceColor!.setUsage(DynamicDrawUsage);
  scene.add(marks);
  const markFree = new Color(0.2, 0.5, 0.26);
  const markColor = new Color();
  // Under each hero, a pad in its colour, matched to the owner's reference: a wash the ground shows
  // through and a crisp, lighter rim line, both exactly one cell, so pads that touch meet at a hard seam
  // and never paint into each other. A pad beside the road stops at the kerb. Light spills a little past
  // the block only on sides with no pad and no kerb. Only the first `count` instances are drawn.
  const padMaterial = track(new MeshBasicMaterial({ map: track(padTintTexture()), transparent: true, depthWrite: false, toneMapped: false }));
  const pads = new InstancedMesh(markGeometry, padMaterial, tileKeys.length);
  const lineMaterial = track(new MeshBasicMaterial({ map: track(padLineTexture()), transparent: true, depthWrite: false, toneMapped: false }));
  const padLines = new InstancedMesh(markGeometry, lineMaterial, tileKeys.length);
  const spillGeometry = track(new PlaneGeometry(CELL * (1 + 2 * PAD_SPILL), CELL * (1 + 2 * PAD_SPILL)));
  spillGeometry.rotateX(-Math.PI / 2);
  /** Per pad: which sides may spill (+x, -x, +z, -z), which corners (+x+z, +x-z, -x+z, -x-z), and the colour. */
  const spillSides = new InstancedBufferAttribute(new Float32Array(tileKeys.length * 4), 4);
  const spillCorners = new InstancedBufferAttribute(new Float32Array(tileKeys.length * 4), 4);
  const spillColors = new InstancedBufferAttribute(new Float32Array(tileKeys.length * 3), 3);
  for (const attribute of [spillSides, spillCorners, spillColors]) attribute.setUsage(DynamicDrawUsage);
  spillGeometry.setAttribute('aSides', spillSides);
  spillGeometry.setAttribute('aCorners', spillCorners);
  spillGeometry.setAttribute('aColor', spillColors);
  const spillMaterial = track(
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        attribute vec4 aSides;
        attribute vec4 aCorners;
        attribute vec3 aColor;
        varying vec2 vLocal;
        varying vec4 vSides;
        varying vec4 vCorners;
        varying vec3 vColor;
        void main() {
          vLocal = position.xz / ${CELL.toFixed(1)};
          vSides = aSides;
          vCorners = aCorners;
          vColor = aColor;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vLocal;
        varying vec4 vSides;
        varying vec4 vCorners;
        varying vec3 vColor;
        void main() {
          // Distance outside the pad's cell, in cells; nothing is drawn inside it.
          vec2 q = abs(vLocal) - 0.5;
          if (max(q.x, q.y) <= 0.0) discard;
          float sx = vLocal.x > 0.0 ? vSides.x : vSides.y;
          float sz = vLocal.y > 0.0 ? vSides.z : vSides.w;
          float open;
          float d;
          if (q.x > 0.0 && q.y > 0.0) {
            float corner = vLocal.x > 0.0 ? (vLocal.y > 0.0 ? vCorners.x : vCorners.y) : (vLocal.y > 0.0 ? vCorners.z : vCorners.w);
            open = sx * sz * corner;
            d = length(q);
          } else if (q.x > 0.0) {
            open = sx;
            d = q.x;
          } else {
            open = sz;
            d = q.y;
          }
          float a = open * 0.55 * exp(-d / 0.045) * (1.0 - smoothstep(${(PAD_SPILL - 0.04).toFixed(3)}, ${PAD_SPILL.toFixed(3)}, d));
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor, a);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const padSpill = new InstancedMesh(spillGeometry, spillMaterial, tileKeys.length);
  for (const mesh of [pads, padLines, padSpill]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  for (const mesh of [pads, padLines]) {
    mesh.setColorAt(0, markColor);
    mesh.instanceColor!.setUsage(DynamicDrawUsage);
  }
  padSpill.renderOrder = 1;
  pads.renderOrder = 2;
  padLines.renderOrder = 3;
  // A hero colour's wash, and its lighter line and spill.
  const padTints = new Map<Color, [Color, Color]>();
  const padTint = (color: Color): [Color, Color] => {
    let tint = padTints.get(color);
    if (!tint) {
      const hsl = { h: 0, s: 0, l: 0 };
      color.getHSL(hsl);
      // A grey (the level 1 pad, ask A05) stays grey: only a real hue is pushed to full saturation.
      const grey = hsl.s < 0.25;
      const s = grey ? hsl.s * 0.5 : Math.min(1, hsl.s * 1.1 + 0.15);
      padTints.set(color, (tint = [new Color().setHSL(hsl.h, s, 0.6), new Color().setHSL(hsl.h, grey ? hsl.s * 0.5 : 1, 0.63)]));
    }
    return tint;
  };
  const lineColor = new Color();
  const padWash = new Color();
  const padLight = new Color();
  const padPosition = new Vector3();
  const padScale = new Vector3();
  const noTurn = new Quaternion();
  /** How much of a cell the kerb covers on a lawn cell beside the road. */
  const kerbInset = KERB.width / CELL;
  const isPad = (occupied: ReadonlyMap<number, PadMark>, c: number, r: number): boolean =>
    c >= 0 && r >= 0 && c < cols && r < rows && occupied.has(r * cols + c);
  const isRoadCell = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && map.pathTiles.has(r * cols + c);
  // The cell under the pointer while placing.
  const hoverMaterial = track(markMaterial.clone());
  const hoverMark = new Mesh(markGeometry, hoverMaterial);
  hoverMark.visible = false;
  scene.add(hoverMark);
  const hoverGood = new Color(0.55, 1.0, 0.5);
  const hoverBad = new Color(1.0, 0.22, 0.16);

  // ---------- cliffs ----------
  const cliffs = new Builder();
  const cliffUv = (p: V3): readonly [number, number] => [(p[0] + p[2]) / REPEAT.cliff, p[1] / REPEAT.cliff];
  /** A point on the cliff below coast position (x, z): level 0 is the grass edge, 2 the tip far below. */
  const cliffPoint = (x: number, z: number, level: number): V3 => {
    const y = groundY(x, z);
    if (level === 0) return [x, y, z];
    const length = Math.hypot(x, z) || 1;
    const inX = -x / length, inZ = -z / length; // towards the middle of the island
    const jitter = hash(Math.round(x * 2), Math.round(z * 2), 91);
    if (level === 1) {
      const bulge = 0.9 * (jitter - 0.3);
      return [x - inX * bulge, y - 2.4 - 2 * jitter, z - inZ * bulge];
    }
    const inset = 5 + 6 * hash(Math.round(x * 2), Math.round(z * 2), 92);
    return [x + inX * inset, -18 - 8 * jitter, z + inZ * inset];
  };
  const cliffShades: readonly V3[] = [[0.95, 0.9, 0.86], [0.5, 0.44, 0.5], [0.05, 0.04, 0.08]];
  for (let r = -MARGIN; r < rows + MARGIN; r++) {
    for (let c = -MARGIN; c < cols + MARGIN; c++) {
      if (kind(c, r) === VOID) continue;
      for (const side of SIDES) {
        if (kind(c + side.dc, r + side.dr) !== VOID) continue;
        // The coast edge of this cell, split in two so it meets the grass vertices exactly.
        for (let half = 0; half < 2; half++) {
          const t0 = half / 2, t1 = (half + 1) / 2;
          const ax = side.dc !== 0 ? wx(c + (side.dc > 0 ? 1 : 0)) : wx(c + t0);
          const az = side.dr !== 0 ? wz(r + (side.dr > 0 ? 1 : 0)) : wz(r + t0);
          const bx = side.dc !== 0 ? ax : wx(c + t1);
          const bz = side.dr !== 0 ? az : wz(r + t1);
          for (let level = 0; level < 2; level++) {
            cliffs.quad(
              [cliffPoint(ax, az, level), cliffPoint(bx, bz, level), cliffPoint(bx, bz, level + 1), cliffPoint(ax, az, level + 1)],
              [side.dc, 0.2, side.dr],
              cliffUv,
              [cliffShades[level]!, cliffShades[level]!, cliffShades[level + 1]!, cliffShades[level + 1]!],
              true,
            );
          }
        }
      }
    }
  }
  const cliffMesh = new Mesh(track(cliffs.build()), track(surfaceMaterial(masonryMaps, { normalScale: 1.6, color: '#a99aa8' })));
  scene.add(cliffMesh);

  // ---------- the void below ----------
  const voidMaterial = track(
    new ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      fog: false,
      vertexShader: /* glsl */ `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vPos;
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float a = 0.5, s = 0.0;
          for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.0, 9.0); a *= 0.5; }
          return s;
        }
        void main() {
          vec2 p = vPos * 0.011;
          vec2 warp = vec2(fbm(p * 1.3 + uTime * 0.012), fbm(p * 1.3 + 7.3 - uTime * 0.009));
          float n = fbm(p + warp * 1.7);
          float m = fbm(p * 2.1 - warp + 3.1);
          vec3 col = vec3(0.010, 0.008, 0.030);
          col = mix(col, vec3(0.15, 0.05, 0.30), smoothstep(0.35, 0.78, n));
          col = mix(col, vec3(0.03, 0.24, 0.33), smoothstep(0.52, 0.85, m) * 0.7);
          col += vec3(0.60, 0.28, 0.85) * pow(smoothstep(0.55, 0.95, n * m * 2.3), 2.0) * 0.7;
          vec2 cell = floor(vPos * 0.8);
          vec2 f = fract(vPos * 0.8) - 0.5;
          float star = step(0.996, hash(cell)) * (0.6 + 0.4 * sin(uTime * 1.5 + hash(cell + 3.0) * 40.0));
          col += vec3(0.8, 0.86, 1.0) * star * smoothstep(0.32, 0.0, length(f));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const voidMesh = new Mesh(track(new PlaneGeometry(1800, 1800)), voidMaterial);
  voidMesh.rotation.x = -Math.PI / 2;
  voidMesh.position.y = -46;
  scene.add(voidMesh);
  scene.background = new Color('#05040c');
  scene.fog = new Fog('#0b0818', 75, 260);

  // ---------- light ----------
  const sky = new HemisphereLight('#b4c2ff', '#4b3a4e', 1.15);
  scene.add(sky);
  const sun = new DirectionalLight('#fff0dc', 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.035;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  scene.add(sun, sun.target);
  // Axes of the shadow map on the ground, used to move the frustum in whole texels (no shadow shimmer while panning).
  const lightRight = new Vector3().crossVectors(new Vector3(0, 1, 0), SUN_DIRECTION).normalize();
  const lightUp = new Vector3().crossVectors(SUN_DIRECTION, lightRight).normalize();
  const focus = new Vector3();
  let shadowHalf = 0;

  function followShadows(view: WorldView): void {
    // Cover what the camera sees at this zoom, in steps so the projection rarely changes.
    const tanHalfFov = 0.3443;
    const needed = Math.max(tanHalfFov * view.distance * view.aspect * 1.25 + 4, tanHalfFov * view.distance * 1.9 + 5);
    const half = Math.ceil(needed / 4) * 4;
    if (half !== shadowHalf) {
      shadowHalf = half;
      const cam = sun.shadow.camera;
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.updateProjectionMatrix();
    }
    const texel = (2 * shadowHalf) / SHADOW_MAP;
    focus.set(view.x, 0, view.z);
    const a = Math.round(focus.dot(lightRight) / texel) * texel;
    const b = Math.round(focus.dot(lightUp) / texel) * texel;
    const c = focus.dot(SUN_DIRECTION);
    focus.set(0, 0, 0).addScaledVector(lightRight, a).addScaledVector(lightUp, b).addScaledVector(SUN_DIRECTION, c);
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(SUN_DIRECTION, 110);
    sun.target.updateMatrixWorld();
  }

  return {
    update(clock, view, placing, occupied, hover) {
      voidMaterial.uniforms.uTime!.value = clock;
      followShadows(view);
      for (let i = 0; i < tileKeys.length; i++) {
        const key = tileKeys[i]!;
        if (placing && !occupied.has(key)) markColor.copy(markFree).multiplyScalar(0.8 + 0.2 * Math.sin(clock * 3));
        else markColor.setScalar(0);
        marks.setColorAt(i, markColor);
      }
      marks.instanceColor!.needsUpdate = true;
      let padCount = 0;
      for (const [key, pad] of occupied) {
        const [baseTint, baseLight] = padTint(pad.color);
        const tint = padWash.copy(baseTint).multiplyScalar(pad.bright);
        const light = padLight.copy(baseLight).multiplyScalar(pad.bright);
        const c = key % cols;
        const r = Math.floor(key / cols);
        // Sides beside the road stop at the kerb's inner face and do not spill.
        const roadE = isRoadCell(c + 1, r), roadW = isRoadCell(c - 1, r), roadS = isRoadCell(c, r + 1), roadN = isRoadCell(c, r - 1);
        const e = roadE ? kerbInset : 0, w = roadW ? kerbInset : 0, s = roadS ? kerbInset : 0, n = roadN ? kerbInset : 0;
        padPosition.set(wx(c + 0.5 + (w - e) / 2), GROUND_HEIGHT + 0.02, wz(r + 0.5 + (n - s) / 2));
        padScale.set(1 - e - w, 1, 1 - s - n);
        pads.setMatrixAt(padCount, matrix.compose(padPosition, noTurn, padScale));
        pads.setColorAt(padCount, tint);
        padPosition.y = GROUND_HEIGHT + 0.025;
        padLines.setMatrixAt(padCount, matrix.compose(padPosition, noTurn, padScale));
        // A slight shimmer, ±3 %, like a lit tube on the mains.
        padLines.setColorAt(padCount, lineColor.copy(light).multiplyScalar(0.97 + 0.03 * Math.sin(clock * 2.1 + key)));
        padSpill.setMatrixAt(padCount, matrix.makeTranslation(wx(c + 0.5), GROUND_HEIGHT + 0.02, wz(r + 0.5)));
        const openE = !roadE && !isPad(occupied, c + 1, r) ? 1 : 0;
        const openW = !roadW && !isPad(occupied, c - 1, r) ? 1 : 0;
        const openS = !roadS && !isPad(occupied, c, r + 1) ? 1 : 0;
        const openN = !roadN && !isPad(occupied, c, r - 1) ? 1 : 0;
        spillSides.setXYZW(padCount, openE, openW, openS, openN);
        spillCorners.setXYZW(
          padCount,
          isPad(occupied, c + 1, r + 1) ? 0 : 1,
          isPad(occupied, c + 1, r - 1) ? 0 : 1,
          isPad(occupied, c - 1, r + 1) ? 0 : 1,
          isPad(occupied, c - 1, r - 1) ? 0 : 1,
        );
        spillColors.setXYZ(padCount, light.r, light.g, light.b);
        padCount++;
      }
      for (const mesh of [pads, padLines, padSpill]) {
        mesh.count = padCount;
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const mesh of [pads, padLines]) mesh.instanceColor!.needsUpdate = true;
      for (const attribute of [spillSides, spillCorners, spillColors]) attribute.needsUpdate = true;
      hoverMark.visible = placing && hover !== null;
      if (hover && hoverMark.visible) {
        const key = hover.row * cols + hover.col;
        const y = map.pathTiles.has(key) ? 0.04 : GROUND_HEIGHT + 0.05;
        hoverMark.position.set(wx(hover.col + 0.5), y, wz(hover.row + 0.5));
        hoverMaterial.color.copy(map.buildTiles.has(key) && !occupied.has(key) ? hoverGood : hoverBad);
      }
    },

    dispose() {
      scene.remove(grassMesh, roadMesh, wallMesh, marks, pads, padLines, padSpill, hoverMark, cliffMesh, voidMesh, sky, sun, sun.target);
      sun.shadow.map?.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
