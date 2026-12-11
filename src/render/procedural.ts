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

/**
 * Square grey setts laid on the diagonal with thin dark joints: the enemy road.
 * One even grey, so the road reads as one calm shape and whatever walks on it
 * stands out. `rows` setts fit along each diagonal of the texture.
 */
export function settSurface(size: number, rows = 8): SurfaceMaps {
  return bakeSurface(size, 4, true, false, (u, v, out) => {
    // Diagonal lattice. A step of one texture width moves (i, j) by (rows, rows) or (rows, -rows),
    // so a stone is named by (i + j, i - j) wrapped at 2 * rows and the texture tiles.
    const a = (u + v) * rows;
    const b = (u - v) * rows;
    const i = Math.floor(a);
    const j = Math.floor(b);
    const si = wrap(i + j, 2 * rows);
    const sj = wrap(i - j, 2 * rows);
    const id = hash(si, sj, 61);
    // Distance from the stone's rounded edge, inwards, in stone widths.
    const qx = Math.abs(a - i - 0.5) - 0.34;
    const qy = Math.abs(b - j - 0.5) - 0.34;
    const edge = 0.16 - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
    const stone = smoothstep(0.02, 0.055, edge);
    const broad = fbm(u, v, 5, 63, 3);
    const grain = fbm(u, v, 72, 64, 3);
    // Stones differ only a little in brightness; edges are worn lighter. The grey leans cool
    // because the sun is warm: on screen it comes out neutral.
    const worn = 1 + 0.05 * (1 - smoothstep(0.06, 0.18, edge));
    const tone = (0.95 + 0.1 * id) * (0.95 + 0.1 * broad) * (0.93 + 0.14 * grain) * worn;
    const dirt = 0.85 + 0.3 * grain;
    out.r = mix(0.26 * dirt, 0.43 * tone, stone);
    out.g = mix(0.26 * dirt, 0.44 * tone, stone);
    out.b = mix(0.27 * dirt, 0.452 * tone, stone);
    out.height = stone * (0.72 + 0.2 * smoothstep(0.07, 0.3, edge) + 0.08 * grain) + (1 - stone) * 0.1 * grain;
    out.rough = mix(0.96, 0.74 + 0.2 * grain, stone);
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
    const shade = (0.8 + 0.2 * tuftId + 0.2 * patch) * (0.8 + 0.4 * speck) * (0.86 + 0.2 * dome) * (0.9 + 0.2 * fine);
    out.r = mix(mix(0.3, 0.38, dry) * shade, 0.78, bloom);
    out.g = mix(mix(0.44, 0.43, dry) * shade, 0.7, bloom);
    out.b = mix(mix(0.17, 0.13, dry) * shade, 0.86, bloom);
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
 * A square frame with bright corners, for additive marks on one cell: the cell
 * under the pointer while placing, and the cell a hero stands on.
 */
export function cellFrameTexture(size = 128): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  const inset = size * 0.09;
  const side = size - 2 * inset;
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(inset, inset, side, side);
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = size * 0.07;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = size * 0.022;
  ctx.strokeRect(inset, inset, side, side);
  // Brighter brackets in the corners.
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = size * 0.045;
  const arm = side * 0.24;
  for (const [cx, cy, dx, dy] of [[inset, inset, 1, 1], [size - inset, inset, -1, 1], [inset, size - inset, 1, -1], [size - inset, size - inset, -1, -1]] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * arm, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * arm);
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** How much bigger than a cell the pad glow quad is: the glow spills this far past the cell on each side. */
export const PAD_GLOW_SPREAD = 1.6;

/** Fills an RGBA canvas from a function of the pixel centre in 0..1, returning [luminance, alpha] in 0..1. */
function paint(size: number, at: (u: number, v: number) => [number, number]): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [l, a] = at((x + 0.5) / size, (y + 0.5) / size);
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.round(Math.min(1, Math.max(0, l)) * 255);
      image.data[i + 3] = Math.round(Math.min(1, Math.max(0, a)) * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * The colour wash under a hero, one cell. The ground shows through it: thin in the middle, denser in a
 * broad band along the rim, with a little mottling so it reads as light on the ground, not a sticker.
 */
export function padTintTexture(size = 128): CanvasTexture {
  return paint(size, (u, v) => {
    const edge = Math.min(u, v, 1 - u, 1 - v);
    const rim = 1 - smoothstep(0, 0.22, edge);
    const mottle = fbm(u, v, 4, 503, 3);
    return [1, (0.44 + 0.46 * rim ** 1.6 + 0.12 * (mottle - 0.5)) * smoothstep(0, 0.012, edge)];
  });
}

/**
 * Glow along a hero pad's rim, on a quad `PAD_GLOW_SPREAD` cells wide, as alpha over white: densest on
 * the cell's edge, fading over a fifth of a cell inwards and a little less outwards, where it spills onto
 * the road. Drawn with normal blending, so where two pads touch their rims overlap instead of adding up
 * to white.
 */
export function padGlowTexture(size = 192): CanvasTexture {
  const half = PAD_GLOW_SPREAD / 2;
  return paint(size, (u, v) => {
    // Signed distance to the cell's outline in cells: negative inside.
    const qx = Math.abs((u - 0.5) * PAD_GLOW_SPREAD) - 0.5;
    const qy = Math.abs((v - 0.5) * PAD_GLOW_SPREAD) - 0.5;
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
    const glow = d < 0 ? Math.exp(-((d / 0.075) ** 2)) * 0.9 + Math.exp(-((d / 0.02) ** 2)) * 0.1 : Math.exp(-((d / 0.07) ** 2));
    const fade = 1 - smoothstep(half - 0.12, half, Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * PAD_GLOW_SPREAD);
    return [1, glow * fade];
  });
}

/**
 * A soft ring for additive drawing on a quad whose half width is 1: a bright line at `radius` that falls
 * off on both sides, over a faint wash inside that grows towards the line. Used for the selection ring
 * and the attack range.
 */
export function ringGlowTexture(size: number, radius: number, width: number, wash: number): CanvasTexture {
  return paint(size, (u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2;
    const line = Math.exp(-(((r - radius) / width) ** 2));
    const inside = r < radius ? wash * (r / radius) ** 3 : 0;
    return [Math.min(1, line + inside) * (1 - smoothstep(0.97, 1, r)), 1];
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
