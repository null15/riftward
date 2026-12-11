import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';

/**
 * Procedural surface textures, baked once at startup. The world ships no image
 * files, so the first frame never waits on a download, and every surface still
 * has grain, colour variation and relief instead of one flat colour.
 * All noise here is periodic, so the textures tile without seams.
 */

/** Stable pseudo-random number in 0..1 for an integer lattice point. */
export function hash(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const wrap = (i: number, period: number): number => ((i % period) + period) % period;
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Smooth lattice noise in 0..1. `x` and `y` are in lattice units and wrap at `period`. */
function valueNoise(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(wrap(x0, period), wrap(y0, period), seed);
  const b = hash(wrap(x0 + 1, period), wrap(y0, period), seed);
  const c = hash(wrap(x0, period), wrap(y0 + 1, period), seed);
  const d = hash(wrap(x0 + 1, period), wrap(y0 + 1, period), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Fractal noise in 0..1 over the unit square, tiling at its edges. */
export function fbm(u: number, v: number, frequency: number, seed: number, octaves: number): number {
  let amplitude = 0.5;
  let f = frequency;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amplitude * valueNoise(u * f, v * f, f, seed + o * 17);
    norm += amplitude;
    amplitude *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

const cell = { f1: 0, f2: 0, id: 0 };
/** Cellular noise over the unit square: distance to the nearest and second nearest point, and the nearest cell's id. */
function worley(u: number, v: number, period: number, seed: number): { f1: number; f2: number; id: number } {
  const x = u * period;
  const y = v * period;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const gx = wrap(cx + dx, period);
      const gy = wrap(cy + dy, period);
      const px = cx + dx + 0.15 + 0.7 * hash(gx, gy, seed);
      const py = cy + dy + 0.15 + 0.7 * hash(gx, gy, seed + 7);
      const d = Math.hypot(px - x, py - y);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = hash(gx, gy, seed + 13);
      } else if (d < f2) f2 = d;
    }
  }
  cell.f1 = f1;
  cell.f2 = f2;
  cell.id = id;
  return cell;
}

/** One texel of a surface: colour in sRGB 0..1, relief 0..1, roughness 0..1, glow 0..1, alpha 0..1 (1 unless set). */
export interface Texel {
  r: number;
  g: number;
  b: number;
  height: number;
  rough: number;
  glow: number;
  alpha: number;
}
export interface SurfaceMaps {
  map: DataTexture;
  normalMap: DataTexture;
  roughnessMap: DataTexture;
  emissiveMap: DataTexture | null;
}

function dataTexture(data: Uint8Array, size: number, srgb: boolean, repeat: boolean): DataTexture {
  const texture = new DataTexture(data, size, size);
  if (srgb) texture.colorSpace = SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** Evaluates `shade` for every texel and packs colour, normal, roughness and glow maps. */
export function bakeSurface(
  size: number,
  relief: number,
  repeat: boolean,
  withGlow: boolean,
  shade: (u: number, v: number, out: Texel) => void,
): SurfaceMaps {
  const count = size * size;
  const color = new Uint8Array(count * 4);
  const rough = new Uint8Array(count * 4);
  const glow = withGlow ? new Uint8Array(count * 4) : null;
  const heights = new Float32Array(count);
  const texel: Texel = { r: 0, g: 0, b: 0, height: 0, rough: 1, glow: 0, alpha: 1 };
  const to8 = (x: number): number => Math.max(0, Math.min(255, Math.round(x * 255)));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      texel.glow = 0;
      texel.alpha = 1;
      shade((x + 0.5) / size, (y + 0.5) / size, texel);
      const i = y * size + x;
      color[i * 4] = to8(texel.r);
      color[i * 4 + 1] = to8(texel.g);
      color[i * 4 + 2] = to8(texel.b);
      color[i * 4 + 3] = to8(texel.alpha);
      // three.js reads roughness from the green channel.
      rough[i * 4] = 255;
      rough[i * 4 + 1] = to8(texel.rough);
      rough[i * 4 + 2] = 0;
      rough[i * 4 + 3] = 255;
      if (glow) {
        const g = to8(texel.glow);
        glow[i * 4] = glow[i * 4 + 1] = glow[i * 4 + 2] = g;
        glow[i * 4 + 3] = 255;
      }
      heights[i] = texel.height;
    }
  }
  const normal = new Uint8Array(count * 4);
  const at = (x: number, y: number): number => {
    const xx = repeat ? wrap(x, size) : Math.max(0, Math.min(size - 1, x));
    const yy = repeat ? wrap(y, size) : Math.max(0, Math.min(size - 1, y));
    return heights[yy * size + xx]!;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * relief;
      const dy = (at(x, y + 1) - at(x, y - 1)) * relief;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      normal[i] = to8(-dx * inv * 0.5 + 0.5);
      normal[i + 1] = to8(-dy * inv * 0.5 + 0.5);
      normal[i + 2] = to8(inv * 0.5 + 0.5);
      normal[i + 3] = 255;
    }
  }
  return {
    map: dataTexture(color, size, true, repeat),
    normalMap: dataTexture(normal, size, false, repeat),
    roughnessMap: dataTexture(rough, size, false, repeat),
    emissiveMap: glow ? dataTexture(glow, size, false, repeat) : null,
  };
}

/** Worn flagstones with dark mossy joints: the enemy road. */
export function flagstoneSurface(size: number): SurfaceMaps {
  // Three stone families so neighbouring slabs differ slightly in hue, not only in brightness.
  const families = [
    [0.47, 0.455, 0.44],
    [0.41, 0.43, 0.47],
    [0.5, 0.465, 0.41],
  ] as const;
  return bakeSurface(size, 5, true, false, (u, v, out) => {
    const w = worley(u, v, 7, 11);
    const edge = w.f2 - w.f1;
    const id = w.id;
    const stone = smoothstep(0.02, 0.085, edge);
    const broad = fbm(u, v, 6, 21, 4);
    const grain = fbm(u, v, 64, 22, 3);
    const moss = smoothstep(0.5, 0.74, fbm(u, v, 5, 23, 4));
    const crack = worley(u, v, 3, 31);
    const cracked = 1 - smoothstep(0.0, 0.014, crack.f2 - crack.f1);
    const family = families[Math.floor(id * 2.999)]!;
    // Slab edges are worn lighter; the middle keeps its colour.
    const worn = 1 + 0.1 * (1 - smoothstep(0.06, 0.2, edge));
    const tone = (0.78 + 0.26 * id + 0.26 * broad) * (0.84 + 0.32 * grain) * (1 - 0.4 * cracked * stone) * worn;
    // Joints are dark earth, green where moss grows; moss also creeps a little onto slab edges.
    const mossOnStone = moss * (1 - smoothstep(0.06, 0.2, edge)) * 0.55;
    const earth = 0.75 + 0.5 * grain;
    out.r = mix(mix(0.1, 0.12, moss) * earth, mix(family[0] * tone, 0.2, mossOnStone), stone);
    out.g = mix(mix(0.085, 0.17, moss) * earth, mix(family[1] * tone, 0.27, mossOnStone), stone);
    out.b = mix(mix(0.075, 0.08, moss) * earth, mix(family[2] * tone, 0.15, mossOnStone), stone);
    out.height = stone * (0.7 + 0.3 * broad) - 0.25 * cracked * stone + (1 - stone) * 0.12 * grain;
    out.rough = mix(0.96, 0.68 + 0.24 * grain, stone);
  });
}

/** Short meadow grass: small tufts of different greens, fine blade speckle, a few tiny flowers. */
export function grassSurface(size: number): SurfaceMaps {
  return bakeSurface(size, 3, true, false, (u, v, out) => {
    const tuft = worley(u, v, 26, 41);
    const tuftId = tuft.id;
    const dome = 1 - smoothstep(0, 0.75, tuft.f1);
    const speck = fbm(u, v, 128, 43, 2);
    const fine = fbm(u, v, 48, 44, 3);
    const patch = fbm(u, v, 5, 45, 4);
    const dry = smoothstep(0.6, 0.85, fbm(u, v, 4, 46, 3)) * 0.5;
    const flower = worley(u, v, 34, 47);
    const bloom = (flower.id > 0.975 ? 1 : 0) * (1 - smoothstep(0.04, 0.09, flower.f1));
    const shade = (0.66 + 0.34 * tuftId + 0.32 * patch) * (0.7 + 0.6 * speck) * (0.8 + 0.3 * dome) * (0.88 + 0.24 * fine);
    out.r = mix(mix(0.16, 0.29, dry) * shade, 0.72, bloom);
    out.g = mix(mix(0.32, 0.33, dry) * shade, 0.64, bloom);
    out.b = mix(mix(0.14, 0.1, dry) * shade, 0.82, bloom);
    out.height = 0.45 * dome + 0.4 * speck + 0.15 * fine;
    out.rough = 0.84 + 0.14 * speck;
  });
}

/** Coursed stone blocks for the road walls, kerbs and cliffs. */
export function masonrySurface(size: number): SurfaceMaps {
  const rows = 4;
  return bakeSurface(size, 6, true, false, (u, v, out) => {
    const row = Math.floor(v * rows);
    const perRow = 2 + (row % 2);
    const shift = hash(row, 0, 51) * 0.5;
    const bu = (u + shift) * perRow;
    const brick = Math.floor(bu);
    const fu = bu - brick;
    const fv = v * rows - row;
    const id = hash(wrap(brick, perRow), row, 52);
    // Distance to the block edge, in block-relative units, corrected for the block's aspect.
    const edge = Math.min(Math.min(fu, 1 - fu) * (rows / perRow) * 2.2, Math.min(fv, 1 - fv));
    const stone = smoothstep(0.03, 0.1, edge);
    const broad = fbm(u, v, 5, 53, 4);
    const grain = fbm(u, v, 56, 54, 3);
    const stain = smoothstep(0.5, 0.8, fbm(u, v * 0.5 + 0.2, 6, 55, 3)) * (1 - fv) * 0.35;
    const tone = (0.7 + 0.45 * id + 0.25 * broad) * (0.85 + 0.3 * grain) * (1 - stain);
    out.r = mix(0.1, 0.5 * tone, stone);
    out.g = mix(0.1, 0.49 * tone, stone);
    out.b = mix(0.11, 0.52 * tone, stone);
    out.height = stone * (0.75 + 0.25 * broad) + (1 - stone) * 0.1 * grain;
    out.rough = mix(0.97, 0.74 + 0.2 * grain, stone);
  });
}

/**
 * A hero spot: a round, worn stone disc set flush into the grass, with a carved
 * rune circle. Alpha cuts the disc out of its square. The glow map marks the
 * carving so the rune can light up under a hero or while one is being placed.
 */
export function spotSurface(size: number): SurfaceMaps {
  return bakeSurface(size, 7, false, true, (u, v, out) => {
    const x = u - 0.5;
    const y = v - 0.5;
    const r = Math.hypot(x, y);
    const angle = Math.atan2(y, x);
    const broad = fbm(u, v, 4, 61, 4);
    const grain = fbm(u, v, 40, 62, 3);
    // Carved grooves: two rings, eight ticks between them, and a diamond in the centre.
    const band = (d: number, centre: number, half: number): number => 1 - smoothstep(half * 0.5, half, Math.abs(d - centre));
    const ring = band(r, 0.33, 0.016);
    const innerRing = band(r, 0.25, 0.009);
    const spoke = Math.abs(((angle / (Math.PI / 4)) % 1 + 1) % 1 - 0.5);
    const ticks = (1 - smoothstep(0.03, 0.07, spoke)) * smoothstep(0.25, 0.26, r) * (1 - smoothstep(0.32, 0.33, r));
    const diamond = band(Math.abs(x) + Math.abs(y), 0.13, 0.013);
    const carve = Math.min(1, ring + innerRing + ticks + diamond);
    // The rim is chipped, and rounded off towards the grass.
    const rim = 0.45 + 0.03 * (fbm(u, v, 10, 63, 2) - 0.5);
    const edge = smoothstep(rim - 0.06, rim, r);
    const tone = (0.74 + 0.36 * broad) * (0.86 + 0.28 * grain) * (1 - 0.55 * carve) * (1 - 0.45 * edge);
    out.r = 0.5 * tone;
    out.g = 0.5 * tone;
    out.b = 0.55 * tone;
    out.height = 0.6 + 0.2 * broad - 0.5 * carve - 0.6 * edge + 0.06 * grain;
    out.rough = 0.72 + 0.2 * grain;
    out.glow = Math.min(1, ring + innerRing * 0.6 + ticks + diamond);
    out.alpha = r < rim ? 1 : 0;
  });
}

/** Soft round glow sprite for additive light effects. */
export function glowTexture(size = 128): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
