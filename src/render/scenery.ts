import {
  AdditiveBlending,
  type BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  DoubleSide,
  Euler,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Quaternion,
  type Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { MapRuntime } from '@/sim';
import { CELL, GROUND_HEIGHT } from './layout';
import { fbm, hash, mix } from './procedural';

export interface Scenery {
  /** World-space flame positions of placed road & building lanterns (for wet puddle reflections!). */
  readonly lanternPositions: readonly Vector3[];
  update(clock: number, windStrength?: number, lanternBoost?: number, mist?: number, dt?: number): void;
  dispose(): void;
}

export interface SceneryOptions {
  map: MapRuntime;
  margin: number;
  quality: 'high' | 'low';
  anisotropy: number;
  kind: (c: number, r: number) => number;
  groundY: (x: number, z: number) => number;
  wx: (c: number) => number;
  wz: (r: number) => number;
  VOID: number;
  GROUND: number;
  BUILD: number;
  PATH: number;
}

interface Placement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  tiltX?: number;
  tiltZ?: number;
  sx: number;
  sy: number;
  sz: number;
  color?: Color;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

function resolveAsset(relPath: string): string {
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL(relPath, document.baseURI).href;
  }
  return relPath;
}

/** Radial warm candlelight glow texture for the ground beneath road lanterns. */
function makeLanternPoolTexture(): CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 212, 128, 0.72)');
  grad.addColorStop(0.32, 'rgba(255, 178, 86, 0.36)');
  grad.addColorStop(0.68, 'rgba(220, 126, 46, 0.10)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Inject gentle breeze & storm wind sway into alpha-cutout tree canopies & forest ferns. */
function injectCanopyWind(
  mat: MeshStandardMaterial,
  timeUniform: { value: number },
  windUniform: { value: number },
  strength: number,
  minHeight: number,
): void {
  mat.customProgramCacheKey = () => `env-canopy-wind-v2-${strength.toFixed(2)}-${minHeight.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindStrength = windUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 instRoot = vec3(0.0);
        #ifdef USE_INSTANCING
          instRoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float hMask = clamp((position.y - ${minHeight.toFixed(2)}) * 0.35, 0.0, 1.0);
        // uWindTime is a monotonic integrated phase accumulator (100% spasm-free!)
        float phase = instRoot.x * 0.21 + instRoot.z * 0.17 + position.x * 0.65 + position.z * 0.55;
        float sway = sin(phase - uWindTime * 1.55) * 0.65 + sin(phase * 2.1 + uWindTime * 2.4) * 0.35;
        transformed.x += sway * uWindStrength * hMask * ${strength.toFixed(3)};
        transformed.z += sway * uWindStrength * hMask * ${(strength * 0.6).toFixed(3)};
        transformed.y += cos(phase - uWindTime * 1.3) * uWindStrength * hMask * ${(strength * 0.25).toFixed(3)};`,
      );
  };
}

/**
 * Loads all 8 bundled CC0 photogrammetry 3D environment props asynchronously
 * (`public/models/env/*.glb`) and places them in camera-safe, story-rich
 * instanced groups derived purely from `map: MapRuntime`.
 *
 * Camera safety (56° South-looking-North view): tall conifers and ancient oaks
 * richly frame the North, West, and East perimeter hills while the South coast
 * stays strictly low-profile (boulders, ferns, low fences) so buildings and
 * playable hero tiles are never occluded.
 */
export function createScenery(scene: Scene, options: SceneryOptions): Scenery {
  const { map, margin, quality, anisotropy, kind, groundY, wx, wz, VOID, GROUND, BUILD, PATH } = options;
  const { cols, rows } = map.def;
  const reducedMotion = prefersReducedMotion();
  const timeUniform = { value: 0 };
  const windUniform = { value: 1 };

  let disposed = false;
  const disposables: { dispose(): void }[] = [];
  const meshes: InstancedMesh[] = [];
  const track = <T extends { dispose(): void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // ---------- 1. Compute deterministic storytelling placements from `map` ----------
  const pines: Placement[] = [];
  const oaks: Placement[] = [];
  const boulders: Placement[] = [];
  const ferns: Placement[] = [];
  const ruins: Placement[] = [];
  const lanterns: Placement[] = [];
  const fences: Placement[] = [];
  const barrels: Placement[] = [];

  const occupiedSpots: { x: number; z: number; r: number }[] = [];
  const isClear = (x: number, z: number, minR: number): boolean => {
    for (const s of occupiedSpots) {
      if (Math.hypot(x - s.x, z - s.z) < s.r + minR) return false;
    }
    return true;
  };
  const reserve = (x: number, z: number, r: number): void => {
    occupiedSpots.push({ x, z, r });
  };

  // Helper: distance in cells outside the playable [0..cols] x [0..rows] rectangle
  const distOutsidePlayable = (c: number, r: number): number => {
    const dx = c < 0 ? -c : c >= cols ? c - cols + 1 : 0;
    const dz = r < 0 ? -r : r >= rows ? r - rows + 1 : 0;
    return Math.hypot(dx, dz);
  };
  const isCliffEdge = (c: number, r: number): boolean =>
    kind(c - 1, r) === VOID || kind(c + 1, r) === VOID || kind(c, r - 1) === VOID || kind(c, r + 1) === VOID;
  const isNearBuilding = (cx: number, cz: number, padCells: number): boolean => {
    for (const b of map.def.buildings ?? []) {
      if (cx >= b.col - padCells && cx <= b.col + b.cols + padCells && cz >= b.row - padCells && cz <= b.row + b.rows + padCells) {
        return true;
      }
    }
    return false;
  };
  const isOnRoadOrBuild = (c: number, r: number): boolean => {
    const k = kind(c, r);
    return k === PATH || k === BUILD;
  };

  const entryPt = map.points[0]!;
  const exitPt = map.points[map.points.length - 1]!;
  const riftWorldX = wx(entryPt.x);
  const riftWorldZ = wz(entryPt.y);
  const wardWorldX = wx(exitPt.x);
  const wardWorldZ = wz(exitPt.y);

  // Reserve space around Rift & Ward so trees/boulders frame rather than clip them
  reserve(riftWorldX, riftWorldZ, 3.2);
  reserve(wardWorldX, wardWorldZ, 3.0);

  // --- A. Building Entrance Lanterns & Tavern/Armoury Camp Barrel Clusters ---
  const mapCenterX = 0;
  const mapCenterZ = 0;
  for (const b of map.def.buildings ?? []) {
    const bCx = wx(b.col + b.cols * 0.5);
    const bCz = wz(b.row + b.rows * 0.5);
    reserve(bCx, bCz, Math.max(b.cols, b.rows) * CELL * 0.62);

    // Place a warm welcoming lantern right beside the building's side edge (off playable tiles if possible)
    const dirX = bCx > mapCenterX ? -1 : 1;
    const dirZ = bCz > mapCenterZ ? -1 : 1;
    // Try candidate spots around the building apron that sit on GROUND (non-BUILD, non-PATH)
    // Note: lantern.glb gooseneck extends along local -Z (Blender +Y -> glTF -Z), so yaw = atan2(-dx, -dz).
    const lanternSpots: [number, number, number][] = [
      [b.col + b.cols + 0.18, b.row + b.rows * 0.5, Math.PI * 0.5],
      [b.col - 0.18, b.row + b.rows * 0.5, -Math.PI * 0.5],
      [b.col + b.cols * 0.5, b.row - 0.18, Math.PI],
      [b.col + b.cols * 0.5, b.row + b.rows + 0.18, 0],
    ];
    for (const [lc, lr, lyaw] of lanternSpots) {
      const ci = Math.floor(lc);
      const ri = Math.floor(lr);
      if (kind(ci, ri) === GROUND && !isNearBuilding(lc, lr, -0.05)) {
        const lx = wx(lc);
        const lz = wz(lr);
        if (isClear(lx, lz, 0.8)) {
          lanterns.push({ x: lx, y: groundY(lx, lz), z: lz, yaw: lyaw, sx: 0.92, sy: 0.92, sz: 0.92 });
          reserve(lx, lz, 0.9);
          break;
        }
      }
    }

    // Tavern & Armoury get cozy supply barrel & antique chest clusters tucked cleanly at their back/outer flank!
    if (b.id === 'tavern' || b.id === 'armoury') {
      const sideC = b.col + (dirX < 0 ? b.cols + 0.45 : -0.45);
      const sideR = b.row + (dirZ < 0 ? b.rows - 0.3 : 0.35);
      const bx = wx(sideC);
      const bz = wz(sideR);
      if (kind(Math.floor(sideC), Math.floor(sideR)) === GROUND && isClear(bx, bz, 0.85)) {
        barrels.push({ x: bx, y: groundY(bx, bz), z: bz, yaw: dirX > 0 ? 0.55 : -0.75, sx: 1.05, sy: 1.05, sz: 1.05 });
        reserve(bx, bz, 0.95);
      }
    }
  }

  // --- B. Road-Side Glowing Lanterns (placed ONLY on outer GROUND/non-BUILD edges hugging the road!) ---
  const roadCandidates: { x: number; z: number; yaw: number; score: number }[] = [];
  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      if (kind(c, r) !== GROUND) continue;
      if (isNearBuilding(c + 0.5, r + 0.5, 0.4)) continue;
      // Check if directly adjacent to road; point gooseneck (local -Z) over the road
      const sides: [number, number, number][] = [
        [1, 0, -Math.PI * 0.5],
        [-1, 0, Math.PI * 0.5],
        [0, 1, Math.PI],
        [0, -1, 0],
      ];
      for (const [dc, dr, yaw] of sides) {
        if (kind(c + dc, r + dr) === PATH) {
          const lx = wx(c + 0.5 + dc * 0.32);
          const lz = wz(r + 0.5 + dr * 0.32);
          roadCandidates.push({ x: lx, z: lz, yaw, score: hash(c, r, 507) });
          break;
        }
      }
    }
  }
  roadCandidates.sort((a, b) => b.score - a.score);
  const maxRoadLanterns = quality === 'high' ? 6 : 3;
  let placedRoadLanterns = 0;
  for (const cand of roadCandidates) {
    if (placedRoadLanterns >= maxRoadLanterns) break;
    // Keep lanterns well-spaced (at least 7.5 world units apart) and away from Rift/Ward
    if (!isClear(cand.x, cand.z, 3.8)) continue;
    lanterns.push({
      x: cand.x,
      y: groundY(cand.x, cand.z),
      z: cand.z,
      yaw: cand.yaw,
      sx: 0.95,
      sy: 0.95,
      sz: 0.95,
    });
    reserve(cand.x, cand.z, 1.1);
    placedRoadLanterns++;
  }

  // --- C. Ancient Rune Ruin Monoliths (scenic outer sentinel overlooks around N/W/E perimeter) ---
  const ruinCandidates: { x: number; z: number; yaw: number; sc: number; score: number }[] = [];
  for (let r = -margin + 1; r < rows - 1; r++) {
    for (let c = -margin + 1; c < cols + margin - 1; c++) {
      if (kind(c, r) !== GROUND) continue;
      const dOut = distOutsidePlayable(c, r);
      if (dOut < 1.3 || dOut > 4.2) continue;
      if (isCliffEdge(c, r)) continue;
      const x = wx(c + 0.5);
      const z = wz(r + 0.5);
      // Prefer scenic overlooks near the NW Rift approach and northern ridge
      const riftBonus = Math.hypot(x - riftWorldX, z - riftWorldZ) < 12 ? 0.35 : 0;
      ruinCandidates.push({
        x,
        z,
        yaw: Math.atan2(-x, -z) + (hash(c, r, 511) - 0.5) * 0.8,
        sc: mix(0.88, 1.25, hash(c, r, 512)),
        score: hash(c, r, 513) + riftBonus,
      });
    }
  }
  ruinCandidates.sort((a, b) => b.score - a.score);
  const maxRuins = quality === 'high' ? 6 : 3;
  let placedRuins = 0;
  for (const rc of ruinCandidates) {
    if (placedRuins >= maxRuins) break;
    if (!isClear(rc.x, rc.z, 5.2)) continue;
    ruins.push({
      x: rc.x,
      y: groundY(rc.x, rc.z) - 0.08,
      z: rc.z,
      yaw: rc.yaw,
      tiltX: (hash(Math.round(rc.x), Math.round(rc.z), 514) - 0.5) * 0.08,
      tiltZ: (hash(Math.round(rc.z), Math.round(rc.x), 515) - 0.5) * 0.08,
      sx: rc.sc,
      sy: rc.sc,
      sz: rc.sc,
    });
    reserve(rc.x, rc.z, 2.2);
    placedRuins++;
  }

  // --- D. Majestic Perimeter Forest (Highland Pines & Ancient Gnarled Oaks on N, W, E hills!) ---
  // STRICT CAMERA SAFETY: NO tall trees south of `r >= rows - 1` so the 56-deg camera never clips foliage!
  const oakTints = [
    new Color('#c8de9c'), // fresh highland summer green
    new Color('#b2ce88'), // deep mossy oak green
    new Color('#dcd08c'), // sunlit warm olive
    new Color('#e8b458'), // dramatic golden-hour autumn sentinel!
  ];
  const pineTints = [
    new Color('#b8cfa8'), // deep alpine fir
    new Color('#c8dcb4'), // sunlit highland spruce
    new Color('#a5be9c'), // cool blue-green conifer
  ];

  const treeStep = quality === 'high' ? 1 : 2;
  for (let r = -margin; r < rows - 1; r += treeStep) {
    for (let c = -margin; c < cols + margin; c += treeStep) {
      if (kind(c, r) !== GROUND) continue;
      if (isOnRoadOrBuild(c, r)) continue;

      const dOut = distOutsidePlayable(c, r);
      // Frame the playable perimeter richly right inside the default 56-deg RTS view without touching playable cells!
      if (dOut < 0.72) continue;
      if (isNearBuilding(c + 0.5, r + 0.5, 1.25)) continue;

      const roll = hash(c, r, 521);
      const grove = fbm((c + 12) / 28, (r + 12) / 28, 8, 522, 2);
      const threshold = isCliffEdge(c, r) ? 0.44 : 0.22;
      if (roll < threshold || grove < 0.18) continue;

      const jx = (hash(c, r, 523) - 0.5) * 1.1;
      const jz = (hash(c, r, 524) - 0.5) * 1.1;
      const x = wx(c + 0.5) + jx;
      const z = wz(r + 0.5) + jz;

      // Extra check that jittered point didn't drift inside playable bounds
      const dc = x / CELL + cols / 2;
      const dr = z / CELL + rows / 2;
      if (kind(Math.floor(dc), Math.floor(dr)) !== GROUND) continue;

      const isOak = hash(c, r, 525) > 0.62;
      const minClear = isOak ? 2.45 : 1.95;
      if (!isClear(x, z, minClear)) continue;

      // Shorter framing conifers/oaks right near the meadow rim, towering sentinels deeper on the outer hills
      const depthFactor = Math.min(1.0, Math.max(0.0, (dOut - 0.7) / 3.2));
      const baseScale = mix(0.72, 1.30, hash(c, r, 526)) * mix(0.78, 1.16, depthFactor);
      const y = groundY(x, z) - 0.10;
      const yaw = hash(c, r, 527) * Math.PI * 2;
      const tiltX = (hash(c, r, 528) - 0.5) * 0.07;
      const tiltZ = (hash(c, r, 529) - 0.5) * 0.07;

      if (isOak) {
        const tintIdx = Math.floor(hash(c, r, 530) * oakTints.length) % oakTints.length;
        oaks.push({
          x,
          y,
          z,
          yaw,
          tiltX,
          tiltZ,
          sx: baseScale * mix(0.92, 1.12, hash(c, r, 531)),
          sy: baseScale * mix(0.90, 1.08, hash(c, r, 532)),
          sz: baseScale * mix(0.92, 1.12, hash(c, r, 531)),
          color: oakTints[tintIdx]!.clone(),
        });
        reserve(x, z, 2.35);
      } else {
        const tintIdx = Math.floor(hash(c, r, 533) * pineTints.length) % pineTints.length;
        pines.push({
          x,
          y,
          z,
          yaw,
          tiltX,
          tiltZ,
          sx: baseScale * mix(0.88, 1.08, hash(c, r, 534)),
          sy: baseScale * mix(0.95, 1.25, hash(c, r, 535)),
          sz: baseScale * mix(0.88, 1.08, hash(c, r, 534)),
          color: pineTints[tintIdx]!.clone(),
        });
        reserve(x, z, 1.85);
      }
    }
  }

  // --- E. Craggy Mossy Boulders (ALL coasts including low-profile South rim & Rift rocks!) ---
  for (let r = -margin; r < rows + margin; r++) {
    for (let c = -margin; c < cols + margin; c++) {
      if (kind(c, r) !== GROUND) continue;
      const dOut = distOutsidePlayable(c, r);
      if (dOut < 0.85) continue;
      if (isNearBuilding(c + 0.5, r + 0.5, 0.9)) continue;

      const edge = isCliffEdge(c, r);
      const roll = hash(c, r, 541);
      if (roll < (edge ? 0.58 : 0.80)) continue;

      const x = wx(c + 0.5) + (hash(c, r, 542) - 0.5) * 1.1;
      const z = wz(r + 0.5) + (hash(c, r, 543) - 0.5) * 1.1;
      if (!isClear(x, z, 1.25)) continue;

      // Keep south-rim boulders low & flat so they frame without blocking the camera
      const southRim = r >= rows;
      const s = mix(southRim ? 0.58 : 0.65, southRim ? 1.05 : 1.55, hash(c, r, 544));
      const sy = s * (southRim ? 0.68 : mix(0.75, 1.18, hash(c, r, 545)));
      const shade = mix(0.82, 1.10, hash(c, r, 546));
      boulders.push({
        x,
        y: groundY(x, z) - 0.08 * s,
        z,
        yaw: hash(c, r, 547) * Math.PI * 2,
        tiltX: (hash(c, r, 548) - 0.5) * 0.25,
        tiltZ: (hash(c, r, 549) - 0.5) * 0.25,
        sx: s * mix(0.85, 1.25, hash(c, r, 550)),
        sy,
        sz: s * mix(0.85, 1.20, hash(c, r, 551)),
        color: new Color(shade, shade * 1.02, shade * 0.98),
      });
      reserve(x, z, 1.1 * s);
    }
  }

  // --- F. Weathered Split-Rail Timber Fences (meadow borders & scenic South vista overlook!) ---
  const fenceLines: { c0: number; r0: number; yaw: number }[] = [
    // Low scenic fence overlooking the South abyssal vista (camera-safe ~0.85m high!)
    { c0: Math.floor(cols * 0.36), r0: rows + 1, yaw: 0.04 },
    { c0: Math.floor(cols * 0.36) + 1.4, r0: rows + 1, yaw: -0.02 },
    // Scenic pasture fence along East & North meadow borders
    { c0: cols + 1, r0: Math.floor(rows * 0.45), yaw: Math.PI * 0.5 + 0.06 },
    { c0: cols + 1, r0: Math.floor(rows * 0.45) + 1.4, yaw: Math.PI * 0.5 - 0.04 },
    { c0: Math.floor(cols * 0.45), r0: -1.4, yaw: -0.05 },
    { c0: Math.floor(cols * 0.45) + 1.4, r0: -1.4, yaw: 0.03 },
  ];
  for (const fl of fenceLines) {
    const ci = Math.floor(fl.c0);
    const ri = Math.floor(fl.r0);
    if (kind(ci, ri) !== GROUND) continue;
    const x = wx(fl.c0);
    const z = wz(fl.r0);
    if (isNearBuilding(fl.c0, fl.r0, 1.1) || !isClear(x, z, 0.9)) continue;
    fences.push({ x, y: groundY(x, z), z, yaw: fl.yaw, sx: 1.0, sy: 0.92, sz: 1.0 });
    reserve(x, z, 1.0);
  }

  // --- G. Lush Forest Ferns tucked around trees, boulders, ruins & hills ---
  const fernTarget = quality === 'high' ? 140 : 45;
  const anchors = [
    ...pines.map((p) => ({ x: p.x, z: p.z, rMin: 0.75, rMax: 1.75 })),
    ...oaks.map((o) => ({ x: o.x, z: o.z, rMin: 0.95, rMax: 2.1 })),
    ...boulders.map((b) => ({ x: b.x, z: b.z, rMin: 0.75, rMax: 1.45 })),
    ...ruins.map((ru) => ({ x: ru.x, z: ru.z, rMin: 0.85, rMax: 1.65 })),
  ];
  for (let i = 0; i < anchors.length && ferns.length < fernTarget; i++) {
    const a = anchors[i]!;
    const subCount = quality === 'high' ? 2 : 1;
    for (let k = 0; k < subCount && ferns.length < fernTarget; k++) {
      const ang = hash(i * 7 + k, k * 13 + i, 561) * Math.PI * 2;
      const rad = mix(a.rMin, a.rMax, hash(i * 11 + k, i, 562));
      const fx = a.x + Math.cos(ang) * rad;
      const fz = a.z + Math.sin(ang) * rad;
      const fc = Math.floor(fx / CELL + cols / 2);
      const fr = Math.floor(fz / CELL + rows / 2);
      if (kind(fc, fr) !== GROUND) continue;
      if (isNearBuilding(fx / CELL + cols / 2, fz / CELL + rows / 2, 0.5)) continue;
      const sc = mix(0.75, 1.42, hash(i * 17 + k, k, 563));
      const gShade = mix(0.78, 1.14, hash(i * 5 + k, i * 3, 564));
      ferns.push({
        x: fx,
        y: groundY(fx, fz) - 0.02,
        z: fz,
        yaw: hash(i * 23 + k, k, 565) * Math.PI * 2,
        sx: sc,
        sy: sc * mix(0.85, 1.15, hash(i, k, 566)),
        sz: sc,
        color: new Color(gShade * 0.92, gShade * 1.06, gShade * 0.84),
      });
    }
  }

  // ---------- 2. Warm Flickering Ground Light Pools, Volumetric Fog Cones & Real PointLights ----------
  const lanternPositions: Vector3[] = [];
  const lanternLights: { light: PointLight; phase: number }[] = [];
  let poolMesh: InstancedMesh | null = null;
  let poolMat: MeshBasicMaterial | null = null;
  let coneMat: ShaderMaterial | null = null;
  if (lanterns.length > 0) {
    const poolGeo = track(new PlaneGeometry(4.4, 4.4));
    poolGeo.rotateX(-Math.PI / 2);
    poolMat = track(
      new MeshBasicMaterial({
        map: track(makeLanternPoolTexture()),
        color: new Color('#ffbe68'),
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        opacity: 0.72,
      }),
    );
    poolMesh = new InstancedMesh(poolGeo, poolMat, lanterns.length);
    poolMesh.renderOrder = 1;

    // Volumetric soft warm lantern cones glowing visibly through highland mist, rain & sunset!
    const coneGeo = track(new ConeGeometry(1.55, 2.35, 16, 1, true));
    coneMat = track(
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        fog: false,
        uniforms: {
          uIntensity: { value: 0.28 },
          uColor: { value: new Color('#ffba62') },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewV;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalV = normalize(mat3(modelViewMatrix * instanceMatrix) * normal);
            vViewV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uIntensity;
          uniform vec3 uColor;
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewV;
          void main() {
            float fresnel = pow(max(abs(dot(normalize(vNormalV), normalize(vViewV))), 0.0001), 1.5);
            float vert = smoothstep(0.0, 0.75, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
            float a = fresnel * vert * uIntensity;
            if (a < 0.003) discard;
            gl_FragColor = vec4(uColor * (1.0 + vUv.y * 0.5), a);
          }`,
      }),
    );
    const coneMesh = new InstancedMesh(coneGeo, coneMat, lanterns.length);
    coneMesh.renderOrder = 6;

    const m4 = new Matrix4();
    lanterns.forEach((l, i) => {
      const ox = -Math.sin(l.yaw) * 0.48;
      const oz = -Math.cos(l.yaw) * 0.48;
      const fx = l.x + ox;
      const fz = l.z + oz;
      const fy = Math.max(GROUND_HEIGHT, l.y) + 1.95 * l.sy;
      lanternPositions.push(new Vector3(fx, fy, fz));
      poolMesh!.setMatrixAt(i, m4.makeTranslation(fx, Math.max(GROUND_HEIGHT, l.y) + 0.035, fz));
      coneMesh.setMatrixAt(i, m4.makeTranslation(fx, Math.max(GROUND_HEIGHT, l.y) + 1.15 * l.sy, fz));
    });
    poolMesh.instanceMatrix.needsUpdate = true;
    coneMesh.instanceMatrix.needsUpdate = true;
    scene.add(poolMesh, coneMesh);
    meshes.push(poolMesh, coneMesh);

    // Real dynamic warm PointLights on up to 4 prominent lanterns on high quality (casts real amber sheen on wet stone & heroes!)
    if (quality === 'high') {
      const sorted = lanternPositions
        .map((p, i) => ({ p, i, dist: Math.hypot(p.x, p.z) }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 4);
      for (const s of sorted) {
        const pl = new PointLight('#ffaa4a', 3.5, 13.5, 1.7);
        pl.position.copy(s.p);
        scene.add(pl);
        lanternLights.push({ light: pl, phase: s.i * 1.9 });
      }
    }
  }

  // ---------- 3. Async GLB Loader -> InstancedMesh Batching ----------
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  const q = new Quaternion();
  const eul = new Euler();
  const pos = new Vector3();
  const scl = new Vector3();
  const instMat = new Matrix4();

  const emissiveFlickerMats: { mat: MeshStandardMaterial; base: number; speed: number }[] = [];

  const loadProp = (
    file: string,
    placements: readonly Placement[],
    opts: { castShadow?: boolean; wind?: { strength: number; minY: number; match: RegExp }; emissiveFlicker?: RegExp } = {},
  ): void => {
    if (placements.length === 0) return;
    const url = resolveAsset(file);
    loader.load(
      url,
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((node) => {
            if (node instanceof Mesh) {
              node.geometry.dispose();
              const mats = Array.isArray(node.material) ? node.material : [node.material];
              for (const m of mats) m.dispose();
            }
          });
          return;
        }
        gltf.scene.updateMatrixWorld(true);

        const parts: { geo: BufferGeometry; mat: Material; name: string }[] = [];
        gltf.scene.traverse((node) => {
          if (!(node instanceof Mesh) || !node.geometry) return;
          const geo = node.geometry.clone();
          geo.applyMatrix4(node.matrixWorld);
          track(geo);
          const rawMat = Array.isArray(node.material) ? node.material[0]! : node.material;
          const mat = rawMat.clone();
          track(mat);

          if (mat instanceof MeshStandardMaterial) {
            if (mat.map) {
              mat.map.anisotropy = anisotropy;
              track(mat.map);
            }
            if (mat.normalMap) {
              mat.normalMap.anisotropy = anisotropy;
              track(mat.normalMap);
            }
            if (mat.roughnessMap) track(mat.roughnessMap);
            if (mat.aoMap) track(mat.aoMap);

            // Alpha-cutout foliage & ferns: crisp cutout shadows + zero depth sorting bugs!
            const isFoliage = /needle|leaf|leaves|canopy|fern/i.test(mat.name) || /needle|leaf|leaves|canopy|fern/i.test(node.name);
            if (isFoliage) {
              mat.alphaTest = 0.40;
              mat.transparent = false;
              mat.depthWrite = true;
              mat.side = DoubleSide;
              mat.roughness = Math.max(mat.roughness, 0.72);
            }
            if (opts.wind && (opts.wind.match.test(mat.name) || opts.wind.match.test(node.name))) {
              injectCanopyWind(mat, timeUniform, windUniform, opts.wind.strength, opts.wind.minY);
            }
            if (opts.emissiveFlicker && (opts.emissiveFlicker.test(mat.name) || opts.emissiveFlicker.test(node.name))) {
              // Keep lantern flame & rune emissive tastefully warm so HDR bloom halos softly (never blown-out white balls!)
              const cappedBase = /rune/i.test(mat.name) ? Math.min(mat.emissiveIntensity, 2.2) : Math.min(mat.emissiveIntensity, 1.85);
              emissiveFlickerMats.push({ mat, base: Math.max(cappedBase, 1.4), speed: /rune/i.test(mat.name) ? 1.8 : 5.4 });
            }
          }
          parts.push({ geo, mat, name: node.name });
        });

        for (const part of parts) {
          const im = new InstancedMesh(part.geo, part.mat, placements.length);
          im.castShadow = opts.castShadow ?? true;
          im.receiveShadow = true;
          const isFoliagePart = /needle|leaf|leaves|canopy|fern/i.test(part.name) || /needle|leaf|leaves|canopy|fern/i.test(part.mat.name);
          for (let i = 0; i < placements.length; i++) {
            const p = placements[i]!;
            eul.set(p.tiltX ?? 0, p.yaw, p.tiltZ ?? 0);
            q.setFromEuler(eul);
            pos.set(p.x, p.y, p.z);
            scl.set(p.sx, p.sy, p.sz);
            im.setMatrixAt(i, instMat.compose(pos, q, scl));
            // Apply per-instance foliage/rock tint only to foliage/rock parts (keep bark/iron natural!)
            if (p.color && (isFoliagePart || /boulder|rock/i.test(file))) {
              im.setColorAt(i, p.color);
            } else if (p.color) {
              im.setColorAt(i, new Color(1, 1, 1));
            }
          }
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
          scene.add(im);
          meshes.push(im);
        }
      },
      undefined,
      (err) => {
        if (import.meta.env.DEV) console.warn(`env prop load failed (${file}):`, err);
      },
    );
  };

  loadProp('models/env/pine.glb', pines, {
    castShadow: true,
    wind: { strength: 0.14, minY: 1.0, match: /needle|foliage/i },
  });
  loadProp('models/env/oak.glb', oaks, {
    castShadow: true,
    wind: { strength: 0.12, minY: 1.8, match: /leaf|leaves|canopy/i },
  });
  loadProp('models/env/boulder.glb', boulders, { castShadow: true });
  loadProp('models/env/fern.glb', ferns, {
    castShadow: false,
    wind: { strength: 0.08, minY: 0.05, match: /fern|leaf/i },
  });
  loadProp('models/env/ruin.glb', ruins, { castShadow: true, emissiveFlicker: /rune/i });
  loadProp('models/env/lantern.glb', lanterns, { castShadow: true, emissiveFlicker: /flame|glow/i });
  loadProp('models/env/fence.glb', fences, { castShadow: true });
  loadProp('models/env/barrels.glb', barrels, { castShadow: true });

  let windPhase = 0;
  let prevClock = 0;

  return {
    lanternPositions,
    update(clock, windStrength = 1, lanternBoost = 1, mist = 0.4, dtArg) {
      const dt = dtArg ?? Math.max(0, clock - prevClock);
      prevClock = clock;
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      const t = reducedMotion ? 0 : clock;
      if (!reducedMotion) {
        windPhase += safeDt * (1.0 + (windStrength - 1.0) * 0.38);
      }
      timeUniform.value = reducedMotion ? 0 : windPhase;
      windUniform.value = reducedMotion ? 0 : Math.min(2.0, windStrength);
      const flicker = 0.93 + 0.05 * Math.sin(t * 5.3) + 0.02 * Math.sin(t * 11.7);
      if (poolMat) {
        poolMat.opacity = Math.min(0.54, (0.24 + 0.18 * lanternBoost) * flicker);
      }
      if (coneMat) {
        // Subtle atmospheric mist halo around lanterns (never blown out!)
        coneMat.uniforms.uIntensity!.value = (0.04 + 0.11 * mist + 0.06 * Math.max(0, lanternBoost - 1.0)) * flicker;
      }
      for (const ll of lanternLights) {
        const lf = 0.92 + 0.06 * Math.sin(t * 6.1 + ll.phase) + 0.02 * Math.sin(t * 13.4 + ll.phase);
        ll.light.intensity = 1.65 * lanternBoost * lf;
      }
      for (const e of emissiveFlickerMats) {
        const boost = /rune/i.test(e.mat.name) ? 1.0 + (lanternBoost - 1.0) * 0.25 : 0.85 + lanternBoost * 0.35;
        e.mat.emissiveIntensity = e.base * boost * (0.92 + 0.08 * Math.sin(t * e.speed));
      }
    },
    dispose() {
      disposed = true;
      for (const m of meshes) scene.remove(m);
      for (const ll of lanternLights) scene.remove(ll.light);
      for (const d of disposables) d.dispose();
    },
  };
}
