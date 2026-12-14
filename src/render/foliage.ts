import {
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  type Scene,
  Vector3,
} from 'three';
import type { MapRuntime } from '@/sim';
import { CELL, GROUND_HEIGHT } from './layout';
import { fbm, hash, mix } from './procedural';

export interface Foliage {
  update(clock: number, occupied: ReadonlyMap<number, unknown>, windStrength?: number, dt?: number): void;
  dispose(): void;
}

export interface FoliageOptions {
  map: MapRuntime;
  margin: number;
  quality: 'high' | 'low';
  kind: (c: number, r: number) => number;
  groundY: (x: number, z: number) => number;
  wx: (c: number) => number;
  wz: (r: number) => number;
  /** Constant cell kind codes shared with world.ts. */
  GROUND: number;
  BUILD: number;
  PATH: number;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

/**
 * Curved multi-blade 3D grass tuft geometry (5 arched tapered blades radiating
 * from the base, 25 tris per tuft). Vertex colors bake lush root-to-tip ambient
 * occlusion and sunlit golden tips; local Y doubles as wind sway weight.
 */
function buildGrassTuftGeometry(): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  const bladeSpecs = [
    { ang: 0.0, lean: 0.24, h: 1.0, w: 0.11, ox: 0.04, oz: 0.0 },
    { ang: 1.28, lean: 0.28, h: 0.86, w: 0.10, ox: -0.04, oz: 0.03 },
    { ang: 2.52, lean: 0.22, h: 0.94, w: 0.11, ox: 0.0, oz: -0.05 },
    { ang: 3.82, lean: 0.30, h: 0.78, w: 0.095, ox: -0.03, oz: -0.04 },
    { ang: 5.08, lean: 0.26, h: 0.90, w: 0.10, ox: 0.05, oz: 0.04 },
  ];

  // 3 vertical tiers -> 2 quads + 1 tapered tip triangle per blade
  const tiers = [
    { t: 0.0, wf: 1.0, bend: 0.0, c: [0.30, 0.42, 0.22] },
    { t: 0.42, wf: 0.74, bend: 0.28, c: [0.58, 0.78, 0.36] },
    { t: 0.78, wf: 0.36, bend: 0.72, c: [0.88, 1.04, 0.50] },
  ];

  for (const b of bladeSpecs) {
    const ca = Math.cos(b.ang);
    const sa = Math.sin(b.ang);
    // Blade tangent (width axis) perpendicular to lean direction
    const tx = -sa;
    const tz = ca;
    const base = pos.length / 3;

    for (const tier of tiers) {
      const y = tier.t * b.h;
      const push = b.lean * tier.bend;
      const cx = b.ox + ca * push;
      const cz = b.oz + sa * push;
      const hw = b.w * 0.5 * tier.wf;
      // Soft upward-tilted normal for silky backlit grass lighting
      const nx = ca * 0.32;
      const ny = 0.92;
      const nz = sa * 0.32;

      pos.push(cx - tx * hw, y, cz - tz * hw);
      nor.push(nx, ny, nz);
      col.push(tier.c[0]!, tier.c[1]!, tier.c[2]!);

      pos.push(cx + tx * hw, y, cz + tz * hw);
      nor.push(nx, ny, nz);
      col.push(tier.c[0]!, tier.c[1]!, tier.c[2]!);
    }

    // Tapered sunlit tip vertex
    const tipX = b.ox + ca * b.lean * 1.15;
    const tipZ = b.oz + sa * b.lean * 1.15;
    pos.push(tipX, b.h, tipZ);
    nor.push(ca * 0.38, 0.88, sa * 0.38);
    col.push(1.05, 1.18, 0.62);

    // 2 quads + tip tri
    idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
    idx.push(base + 2, base + 3, base + 5, base + 2, base + 5, base + 4);
    idx.push(base + 4, base + 5, base + 6);
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/**
 * Delicate 3D highland wildflower cluster (green stem + 4-petal cup blossom, 12 tris).
 * Per-instance color tints the blossom petals cleanly while keeping stems lush green.
 */
function buildWildflowerGeometry(): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  // Two slender staggered stalks per wildflower tuft for natural meadow fullness
  const blooms = [
    { ox: 0.0, oz: 0.0, h: 0.34, r: 0.085, tilt: 0.12 },
    { ox: 0.08, oz: -0.06, h: 0.26, r: 0.068, tilt: -0.15 },
    { ox: -0.07, oz: 0.06, h: 0.22, r: 0.062, tilt: 0.18 },
  ];

  for (const bl of blooms) {
    // 5-petal radial open blossom cup facing skyward so it reads crisply from the 56-deg camera
    const base = pos.length / 3;
    const cx = bl.ox + bl.tilt * 0.15;
    const cz = bl.oz;
    const cy = bl.h;
    pos.push(cx, cy - 0.015, cz);
    nor.push(0, 1, 0);
    col.push(1.15, 1.05, 0.55); // warm golden center stamen

    const petals = 5;
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const a1 = ((i + 0.5) / petals) * Math.PI * 2;
      const a2 = ((i + 1) / petals) * Math.PI * 2;
      const pIdx = pos.length / 3;
      const rMid = bl.r * 0.55;
      pos.push(
        cx + Math.cos(a0) * rMid, cy + 0.01, cz + Math.sin(a0) * rMid,
        cx + Math.cos(a1) * bl.r, cy + 0.025, cz + Math.sin(a1) * bl.r,
        cx + Math.cos(a2) * rMid, cy + 0.01, cz + Math.sin(a2) * rMid,
      );
      for (let k = 0; k < 3; k++) {
        nor.push(Math.cos(a1) * 0.25, 0.96, Math.sin(a1) * 0.25);
        col.push(1.0, 1.0, 1.0);
      }
      idx.push(base, pIdx, pIdx + 1, base, pIdx + 1, pIdx + 2);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Inject travelling breeze & storm-gust sway into a MeshStandardMaterial instanced foliage mesh. */
function injectWindShader(
  mat: MeshStandardMaterial,
  timeUniform: { value: number },
  windUniform: { value: number },
  swayStrength: number,
): void {
  mat.customProgramCacheKey = () => `env-foliage-wind-v2-${swayStrength.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindStrength = windUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 windRoot = vec3(0.0);
        #ifdef USE_INSTANCING
          windRoot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          windRoot = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float bendW = max(position.y, 0.0);
        bendW = bendW * bendW;
        // uWindTime is a monotonic integrated phase accumulator (never spasms on wind speed transitions!)
        float gust = sin(windRoot.x * 0.24 + windRoot.z * 0.18 - uWindTime * 1.95) * 0.65
                   + sin(windRoot.x * 0.61 - windRoot.z * 0.47 - uWindTime * 3.1) * 0.35;
        float stormLean = max(0.0, uWindStrength - 1.1) * 0.22;
        transformed.x += (gust * uWindStrength + stormLean) * bendW * ${swayStrength.toFixed(3)};
        transformed.z += (gust * uWindStrength + stormLean * 0.5) * bendW * ${(swayStrength * 0.55).toFixed(3)};`,
      );
  };
}

/**
 * Living 3D instanced highland grass tufts & wildflowers swaying in travelling
 * wind gusts. Playable BUILD cells keep subtle short micro-tufts along tile edges
 * that dynamically flatten/hide whenever a hero occupies that cell so pads stay
 * razor-clear; outer wildlands & cliff rims burst with lush highland turf & blooms.
 */
export function createFoliage(scene: Scene, options: FoliageOptions): Foliage {
  const { map, margin, quality, kind, groundY, wx, wz, GROUND, BUILD, PATH } = options;
  const { cols, rows } = map.def;
  const reducedMotion = prefersReducedMotion();
  const timeUniform = { value: 0 };
  const windUniform = { value: 1 };

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // Building footprint exclusion so grass never pokes through Tavern/Armoury/Portal floors
  const buildingCells = new Set<number>();
  for (const b of map.def.buildings ?? []) {
    for (let dr = 0; dr < b.rows; dr++) {
      for (let dc = 0; dc < b.cols; dc++) {
        buildingCells.add((b.row + dr) * cols + (b.col + dc));
      }
    }
  }
  const nearBuilding = (c: number, r: number): boolean => {
    for (const b of map.def.buildings ?? []) {
      if (c >= b.col - 0.35 && c <= b.col + b.cols + 0.35 && r >= b.row - 0.35 && r <= b.row + b.rows + 0.35) {
        return true;
      }
    }
    return false;
  };

  const grassTransforms: { matrix: Matrix4; color: Color; tileKey: number }[] = [];
  const flowerTransforms: { matrix: Matrix4; color: Color }[] = [];

  const q = new Quaternion();
  const euler = new Euler();
  const pos = new Vector3();
  const scl = new Vector3();
  const flowerPalette = [
    new Color('#f5f3e6'), // highland daisy ivory
    new Color('#f4cf58'), // meadow buttercup gold
    new Color('#9b86e8'), // highland heather violet
    new Color('#e8b4c4'), // wild clover rose
  ];

  const outerDensity = quality === 'high' ? 8 : 3;
  const buildDensity = quality === 'high' ? 3 : 1;

  for (let r = -margin; r < rows + margin; r++) {
    for (let c = -margin; c < cols + margin; c++) {
      const k = kind(c, r);
      if (k !== GROUND && k !== BUILD) continue;
      if (c >= 0 && r >= 0 && c < cols && r < rows && buildingCells.has(r * cols + c)) continue;

      const isBuild = k === BUILD;
      const tileKey = isBuild ? r * cols + c : -1;
      const roadW = kind(c - 1, r) === PATH;
      const roadE = kind(c + 1, r) === PATH;
      const roadN = kind(c, r - 1) === PATH;
      const roadS = kind(c, r + 1) === PATH;
      const isCliffEdge =
        kind(c - 1, r) === 0 || kind(c + 1, r) === 0 || kind(c, r - 1) === 0 || kind(c, r + 1) === 0;

      const count = isBuild ? buildDensity : isCliffEdge ? Math.max(4, outerDensity - 1) : outerDensity;

      for (let i = 0; i < count; i++) {
        const s1 = hash(c * 13 + i, r * 17 + i * 3, 401);
        const s2 = hash(c * 19 + i * 5, r * 11 + i, 402);
        const s3 = hash(c * 7 + i * 2, r * 23 + i * 7, 403);

        let fx = 0.08 + s1 * 0.84;
        let fz = 0.08 + s2 * 0.84;

        // On playable BUILD cells, bias micro-tufts cleanly toward cell corners so hero feet & center stay crisp
        if (isBuild) {
          if (Math.abs(fx - 0.5) < 0.24 && Math.abs(fz - 0.5) < 0.24) {
            fx = fx < 0.5 ? 0.14 + s3 * 0.12 : 0.74 + s3 * 0.12;
          }
        }
        // Keep clear of bevelled road kerbs
        if (roadW && fx < 0.22) fx = 0.24 + s3 * 0.15;
        if (roadE && fx > 0.78) fx = 0.61 + s3 * 0.15;
        if (roadN && fz < 0.22) fz = 0.24 + s3 * 0.15;
        if (roadS && fz > 0.78) fz = 0.61 + s3 * 0.15;

        if (nearBuilding(c + fx, r + fz)) continue;

        const x = wx(c + fx);
        const z = wz(r + fz);
        const y = groundY(x, z) - 0.015;

        const patch = fbm(x / 90, z / 90, 14, 405, 2);
        const hScale = isBuild
          ? mix(0.14, 0.23, s3)
          : mix(0.32, 0.58, s3) * mix(0.75, 1.18, patch);
        const wScale = isBuild ? mix(0.75, 1.05, s1) : mix(0.95, 1.55, s2);

        euler.set((s1 - 0.5) * 0.18, s2 * Math.PI * 2, (s3 - 0.5) * 0.18);
        q.setFromEuler(euler);
        pos.set(x, y, z);
        scl.set(wScale, hScale, wScale);
        const mat4 = new Matrix4().compose(pos, q, scl);

        // Lush highland emerald on playable lawn; slightly richer warm-olive wild grass on hills
        const tint = new Color().setRGB(
          mix(isBuild ? 0.72 : 0.62, isBuild ? 1.02 : 0.96, patch),
          mix(isBuild ? 0.88 : 0.76, isBuild ? 1.10 : 1.02, patch),
          mix(isBuild ? 0.62 : 0.54, isBuild ? 0.82 : 0.76, patch),
        );
        grassTransforms.push({ matrix: mat4, color: tint, tileKey });
      }

      // Scatter delicate wildflower clusters across outer highland meadows & kerb edges (never build centers!)
      if (!isBuild && !nearBuilding(c + 0.5, r + 0.5)) {
        const flowerRoll = hash(c, r, 419);
        const flowerCount = flowerRoll > 0.54 ? (quality === 'high' ? 3 : 1) : 0;
        const species = Math.floor(hash(c * 3, r * 5, 421) * flowerPalette.length) % flowerPalette.length;
        for (let f = 0; f < flowerCount; f++) {
          const u1 = hash(c * 29 + f, r * 31 + f * 3, 423);
          const u2 = hash(c * 37 + f * 7, r * 13 + f, 425);
          const u3 = hash(c * 17 + f * 5, r * 41 + f, 427);
          const fx = 0.15 + u1 * 0.70;
          const fz = 0.15 + u2 * 0.70;
          if ((roadW && fx < 0.24) || (roadE && fx > 0.76) || (roadN && fz < 0.24) || (roadS && fz > 0.76)) continue;
          const x = wx(c + fx);
          const z = wz(r + fz);
          const y = groundY(x, z) - 0.01;
          euler.set(0, u3 * Math.PI * 2, 0);
          q.setFromEuler(euler);
          const s = mix(0.85, 1.35, u3);
          flowerTransforms.push({
            matrix: new Matrix4().compose(pos.set(x, y, z), q, scl.set(s, s, s)),
            color: flowerPalette[species]!.clone().multiplyScalar(mix(0.85, 1.12, u1)),
          });
        }
      }
    }
  }

  // ---------- Build Grass InstancedMesh ----------
  const grassGeo = track(buildGrassTuftGeometry());
  const grassMat = track(
    new MeshStandardMaterial({
      color: '#6b9444',
      roughness: 0.86,
      metalness: 0.0,
      vertexColors: true,
      side: DoubleSide,
    }),
  );
  injectWindShader(grassMat, timeUniform, windUniform, 0.26);

  const grassMesh = new InstancedMesh(grassGeo, grassMat, Math.max(1, grassTransforms.length));
  grassMesh.receiveShadow = true;
  grassMesh.castShadow = false; // avoids noisy grass self-shadow speckle while still receiving tree/hero shadows!
  grassMesh.instanceMatrix.setUsage(DynamicDrawUsage);

  // Map tileKey -> list of grass instance indices for instant hide/restore when heroes occupy tiles
  const byTile = new Map<number, number[]>();
  const baseMatrices: Matrix4[] = new Array(grassTransforms.length);
  for (let i = 0; i < grassTransforms.length; i++) {
    const item = grassTransforms[i]!;
    baseMatrices[i] = item.matrix;
    grassMesh.setMatrixAt(i, item.matrix);
    grassMesh.setColorAt(i, item.color);
    if (item.tileKey >= 0) {
      let arr = byTile.get(item.tileKey);
      if (!arr) byTile.set(item.tileKey, (arr = []));
      arr.push(i);
    }
  }
  grassMesh.count = grassTransforms.length;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);

  // ---------- Build Wildflower InstancedMesh ----------
  const flowerGeo = track(buildWildflowerGeometry());
  const flowerMat = track(
    new MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.75,
      metalness: 0.0,
      vertexColors: true,
      side: DoubleSide,
    }),
  );
  injectWindShader(flowerMat, timeUniform, windUniform, 0.20);

  const flowerMesh = new InstancedMesh(flowerGeo, flowerMat, Math.max(1, flowerTransforms.length));
  flowerMesh.receiveShadow = true;
  flowerMesh.castShadow = false;
  for (let i = 0; i < flowerTransforms.length; i++) {
    const item = flowerTransforms[i]!;
    flowerMesh.setMatrixAt(i, item.matrix);
    flowerMesh.setColorAt(i, item.color);
  }
  flowerMesh.count = flowerTransforms.length;
  flowerMesh.instanceMatrix.needsUpdate = true;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  scene.add(flowerMesh);

  // Track currently hidden occupied tile keys so we only touch matrices on placement/sale
  const hiddenTiles = new Set<number>();
  const hiddenMatrix = new Matrix4().makeScale(0, 0, 0);
  let windPhase = 0;
  let prevClock = 0;

  return {
    update(clock, occupied, windStrength = 1, dtArg) {
      const dt = dtArg ?? Math.max(0, clock - prevClock);
      prevClock = clock;
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      if (!reducedMotion) {
        windPhase += safeDt * (1.0 + (windStrength - 1.0) * 0.38);
      }
      timeUniform.value = reducedMotion ? 0 : windPhase;
      windUniform.value = reducedMotion ? 0 : Math.min(2.0, windStrength);

      let dirty = false;
      for (const key of occupied.keys()) {
        if (hiddenTiles.has(key)) continue;
        hiddenTiles.add(key);
        const indices = byTile.get(key);
        if (indices) {
          for (const idx of indices) grassMesh.setMatrixAt(idx, hiddenMatrix);
          dirty = true;
        }
      }
      for (const key of hiddenTiles) {
        if (occupied.has(key)) continue;
        hiddenTiles.delete(key);
        const indices = byTile.get(key);
        if (indices) {
          for (const idx of indices) grassMesh.setMatrixAt(idx, baseMatrices[idx]!);
          dirty = true;
        }
      }
      if (dirty) grassMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      scene.remove(grassMesh, flowerMesh);
      for (const d of disposables) d.dispose();
    },
  };
}

// Keep unused GROUND_HEIGHT reference clean if needed by callers
void GROUND_HEIGHT;
void CELL;
