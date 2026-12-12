import {
  AdditiveBlending,
  type CanvasTexture,
  Color,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  type Camera,
  type Scene,
  Vector3,
} from 'three';
import type { AttackFx } from '@/sim';
import { fxCount, fxDelta, fxFrameEnd } from './fx/debug';
import { createLayer, disposeLayer, flushLayer, type Layer, pushInstance } from './fx/layers';
import { ATLAS_COLS, ATLAS_ROWS, DECAL_COLS, DECAL_ROWS, decalAtlas, type DecalId, projectileAtlas, type ShapeId, streakTexture } from './fxTextures';
import { glowTexture, ringGlowTexture } from './procedural';

/**
 * Combat effects in world space. Everything is drawn with a few instanced meshes that never cast shadows,
 * so the cost stays flat however busy a wave gets: glow sprites, ribbons (which also draw sparks and
 * lightning), ground rings, light splinters, lit solid chunks (rock, brass, leaves), ground decals (a dark
 * scar layer and a glow layer) and atlas sprites (paint and light). Sparks and chunks fall under gravity
 * and bounce on the ground. The effects only show what the sim already decided. Projectiles in flight live
 * in projectiles.ts; each hero's looks are put together from these parts in fx/kits.ts.
 */

/** How sparks move: hot streaks stretched along their velocity. Kits keep one per look, made once. */
export interface SparkStyle {
  life: number;
  width: number;
  /** Seconds of travel the streak is stretched over. */
  stretch: number;
  gravity: number;
  /** Share of speed lost per second. */
  drag: number;
  /** Share of vertical speed kept on hitting the ground; 0 stops dead. */
  bounce: number;
  /** Without a direction: 0 throws flat, 1 throws straight up. */
  up: number;
  /** With a direction: half angle of the cone, in radians. */
  spread: number;
}

/** How solid chunks move and look. Size is in world units; `shape` stretches the body per axis. */
export interface ChunkStyle {
  life: number;
  size: number;
  shape: readonly [number, number, number];
  gravity: number;
  drag: number;
  bounce: number;
  up: number;
  spread: number;
  /** Spin in radians per second. */
  spin: number;
  /** Sideways sway of a falling leaf, in units per second; 0 for a stone. */
  flutter: number;
  /** Self-light at the start, fading as it cools: 0 for cold stone, 1 or more for hot rock or embers. */
  glow: number;
}

/** How a sprite moves and fades. */
export interface SpriteStyle {
  life: number;
  /** Size added per second (negative shrinks). */
  grow: number;
  /** Roll in radians per second. */
  spin: number;
  gravity: number;
  drag: number;
  /** Painted (normal blending, holds its hue on the pale road) instead of light (additive). */
  paint: boolean;
  /** Seconds to fade in. */
  fadeIn: number;
  /** Turns the sprite to point along its velocity on screen (arrows, petals in flight). */
  align: boolean;
  /** Height over width. */
  aspect: number;
}

export interface Effects {
  /** The sprite atlas texture, shared with the projectiles. */
  readonly atlas: CanvasTexture;
  /** True on the low quality tier: counts are cut there. */
  readonly lite: boolean;
  /**
   * The generic look of a basic attack landing at `to` from `from`, by attack kind. Heroes have their own
   * looks in fx/kits.ts; this one is the fallback for a hero without a kit.
   */
  strike(kind: AttackFx, from: Vector3, to: Vector3, color: Color, crit: boolean): void;
  /** A short lightning arc between two points. */
  arc(from: Vector3, to: Vector3, color: Color): void;
  /** A jagged lightning bolt with forks, laid down after `delay` seconds. */
  bolt(from: Vector3, to: Vector3, color: Color, width: number, life: number, delay?: number, forks?: number): void;
  /** A small flash where something hit. */
  spark(at: Vector3, color: Color, size: number): void;
  /** A ring that runs out along the ground from `at` to `radius` world units. */
  ring(at: Vector3, color: Color, radius: number, life?: number): void;
  /** An enemy dies: a flash, a ring and shards in its colour. `size` is the enemy's scale. */
  burst(at: Vector3, color: Color, size: number): void;
  /** Light rising around a hero, for a level up or a buff. */
  rise(at: Vector3, color: Color): void;
  /** One glow sprite. `grow` is added to the size per second; `vel` moves it. The colour is used as given. */
  glow(at: Vector3, color: Color, size: number, life: number, grow?: number, vel?: Vector3): void;
  /** One ribbon of light from a to b that faces the camera. `delay` holds it back. The colour is used as given. */
  streak(a: Vector3, b: Vector3, color: Color, width: number, life: number, delay?: number): void;
  /** Light splinters thrown up from `at`. */
  debris(at: Vector3, color: Color, count: number, speed: number, size: number): void;
  /** A column of light standing on `at`, `height` tall, that thins as it fades. */
  column(at: Vector3, color: Color, height: number, width: number, life: number): void;
  /** Hot sparks under gravity, thrown up or, with `dir`, in a cone along it. The colour is used as given. */
  sparks(at: Vector3, color: Color, count: number, speed: number, style: SparkStyle, dir?: Vector3): void;
  /** Lit solid chunks under gravity: rubble, casings, leaves. */
  chunks(at: Vector3, color: Color, count: number, speed: number, style: ChunkStyle, dir?: Vector3): void;
  /** A dark mark on the ground that lingers and fades: a crack, a scorch, a crater. `aspect` stretches it along its angle. */
  scar(at: Vector3, cell: DecalId, color: Color, size: number, life: number, angle?: number, aspect?: number): void;
  /** A glowing mark on the ground that cools; `spin` turns it, `grow` widens it per second. */
  mark(at: Vector3, cell: DecalId, color: Color, size: number, life: number, angle?: number, aspect?: number, spin?: number, grow?: number): void;
  /** A ground mark drawn for this frame only. */
  markNow(at: Vector3, cell: DecalId, color: Color, size: number, angle: number, alpha: number, glow: boolean, aspect?: number): void;
  /** One atlas sprite that moves, turns and fades by its style. `delay` holds it back. */
  sprite(at: Vector3, cell: ShapeId, color: Color, size: number, style: SpriteStyle, vel?: Vector3, angle?: number, delay?: number): void;
  /** An atlas sprite drawn for this frame only. */
  spriteNow(at: Vector3, cell: ShapeId, color: Color, size: number, angle: number, alpha: number, paint?: boolean, aspect?: number): void;
  /**
   * Ages and moves every effect by `dt` without drawing. The combat view calls it inside each of its
   * sub-steps, so what it spawns mid-frame ages from the moment it was spawned; `update` then moves on
   * only by what is left of the frame.
   */
  advance(dt: number): void;
  /**
   * Drops what markNow and spriteNow queued. The combat view calls it at the start of each sub-step,
   * so a long frame draws each charge once, from its last step, and never stacks one copy per step.
   */
  clearNow(): void;
  /** Advances what is left of the frame and draws every effect. */
  update(dt: number, camera: Camera): void;
  dispose(): void;
}

/**
 * Sets `out` to the matrix of a unit quad stretched from a to b and turned about that axis to face
 * `view` (the camera position), `width` wide. Shared with the projectile trails.
 */
export function ribbonMatrix(a: Vector3, b: Vector3, width: number, view: Vector3, out: Matrix4): boolean {
  axisX.subVectors(b, a);
  const length = axisX.length();
  if (length < 1e-4) return false;
  axisX.divideScalar(length);
  mid.addVectors(a, b).multiplyScalar(0.5);
  // Y = toCamera x X and Z = X x Y: a right-handed basis whose face points at the camera.
  axisY.crossVectors(toView.subVectors(view, mid), axisX);
  if (axisY.lengthSq() < 1e-8) axisY.set(0, 1, 0);
  axisY.normalize();
  axisZ.crossVectors(axisX, axisY);
  out.makeBasis(axisX.multiplyScalar(length), axisY.multiplyScalar(width), axisZ).setPosition(mid);
  return true;
}
const axisX = new Vector3();
const axisY = new Vector3();
const axisZ = new Vector3();
const mid = new Vector3();
const toView = new Vector3();

const MAX_GLOWS = 900;
const MAX_RIBBONS = 1400;
const MAX_SPARKS = 700;
const MAX_RINGS = 160;
const MAX_SHARDS = 600;
const MAX_CHUNKS = 360;
const MAX_DECALS = 160;
const MAX_SPRITES = 520;
/** Per-frame marks and sprites (status markers, charges). */
const MAX_NOW = 320;
const GRAVITY = 22;
/** Ground rings sit this high above the road so the kerb never hides them. */
const RING_Y = 0.1;
/** Ground marks lie just above the grass (0.05), under every body. */
const DECAL_Y = 0.066;
/** Sparks and chunks bounce on this floor. */
const FLOOR = 0.05;
/** The longest step the physics takes at once: a slow frame (or a dev clock step) is cut into these. */
const MAX_STEP = 1 / 30;

interface Glow {
  pos: Vector3;
  vel: Vector3;
  color: Color;
  size: number;
  grow: number;
  age: number;
  life: number;
}
interface Ribbon {
  a: Vector3;
  b: Vector3;
  color: Color;
  width: number;
  age: number;
  life: number;
  /** Seconds before it shows, so a slash sweeps instead of appearing whole. */
  delay: number;
}
interface Ring {
  pos: Vector3;
  color: Color;
  radius: number;
  age: number;
  life: number;
}
interface Shard {
  pos: Vector3;
  vel: Vector3;
  spin: Vector3;
  rot: Quaternion;
  color: Color;
  size: number;
  age: number;
  life: number;
}
interface Spark {
  pos: Vector3;
  vel: Vector3;
  color: Color;
  style: SparkStyle;
  age: number;
  life: number;
}
interface Chunk {
  pos: Vector3;
  vel: Vector3;
  axis: Vector3;
  rate: number;
  rot: Quaternion;
  color: Color;
  sx: number;
  sy: number;
  sz: number;
  style: ChunkStyle;
  phase: number;
  age: number;
  life: number;
}
interface Decal {
  pos: Vector3;
  cell: number;
  color: Color;
  size: number;
  aspect: number;
  angle: number;
  spin: number;
  grow: number;
  glow: boolean;
  age: number;
  life: number;
}
interface Sprite {
  pos: Vector3;
  vel: Vector3;
  cell: number;
  color: Color;
  size: number;
  angle: number;
  style: SpriteStyle;
  age: number;
  life: number;
  delay: number;
}
interface Now {
  pos: Vector3;
  cell: number;
  color: Color;
  size: number;
  angle: number;
  alpha: number;
  aspect: number;
  /** Sprites: painted. Marks: glowing. */
  flag: boolean;
}

/** A fixed pool: records are made once and recycled, so a long wave allocates nothing. */
export class Pool<T> {
  readonly items: T[] = [];
  count = 0;
  /** Where a full pool overwrites next. It turns, so a burst of effects replaces many old ones rather than one slot. */
  private cursor = 0;
  constructor(
    private readonly max: number,
    private readonly make: () => T,
  ) {}
  /** The next free record, or, when the pool is full, a live one taken in turn. */
  take(): T {
    if (this.count < this.max) {
      if (this.items.length === this.count) this.items.push(this.make());
      return this.items[this.count++]!;
    }
    this.cursor = (this.cursor + 1) % this.max;
    return this.items[this.cursor]!;
  }
  /** Frees record i by swapping the last live record into its place. */
  free(i: number): void {
    const last = this.count - 1;
    const item = this.items[i]!;
    this.items[i] = this.items[last]!;
    this.items[last] = item;
    this.count--;
  }
}

export const additive = (map: CanvasTexture): MeshBasicMaterial =>
  new MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });

const DEFAULT_SPRITE: SpriteStyle = { life: 0.3, grow: 0, spin: 0, gravity: 0, drag: 0, paint: false, fadeIn: 0, align: false, aspect: 1 };

export function createEffects(scene: Scene, quality: 'high' | 'low'): Effects {
  const lite = quality === 'low';
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(resource: T): T => {
    disposables.push(resource);
    return resource;
  };
  const instanced = (geometry: PlaneGeometry | OctahedronGeometry | IcosahedronGeometry, material: MeshBasicMaterial | MeshStandardMaterial, max: number, order: number): InstancedMesh => {
    const mesh = new InstancedMesh(track(geometry), track(material), max);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, new Color());
    mesh.instanceColor!.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };

  const groundQuad = (): PlaneGeometry => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const glowMesh = instanced(new PlaneGeometry(1, 1), additive(track(glowTexture(64))), MAX_GLOWS, 4);
  const ribbonMesh = instanced(new PlaneGeometry(1, 1), additive(track(streakTexture())), MAX_RIBBONS + MAX_SPARKS, 3);
  // The ring texture's line sits at 0.8 of the half size, so a plane of size 2.5 r draws the line at radius r.
  const ringMesh = instanced(groundQuad(), additive(track(ringGlowTexture(128, 0.8, 0.07, 0.18))), MAX_RINGS, 2);
  const shardMesh = instanced(new OctahedronGeometry(1, 0), new MeshBasicMaterial({ toneMapped: false }), MAX_SHARDS, 1);

  // Lit chunks: a faceted stone shape stretched per kind, with a per-instance self-light that cools.
  const chunkMaterial = new MeshStandardMaterial({ roughness: 0.75, metalness: 0.15, flatShading: true });
  const chunkGlow = new InstancedBufferAttribute(new Float32Array(MAX_CHUNKS), 1);
  chunkGlow.setUsage(DynamicDrawUsage);
  chunkMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float chunkGlow;\nvarying float vChunkGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvChunkGlow = chunkGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vChunkGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vColor.rgb * vChunkGlow;');
  };
  chunkMaterial.customProgramCacheKey = () => 'riftward-fx-chunk';
  const chunkGeometry = new IcosahedronGeometry(1, 0);
  chunkGeometry.setAttribute('chunkGlow', chunkGlow);
  const chunkMesh = instanced(chunkGeometry, chunkMaterial, MAX_CHUNKS, 1);

  // Atlas layers: ground marks (scars painted dark, glows added) and sprites (paint and light).
  const atlas = track(projectileAtlas(lite ? 64 : 128));
  const decals = track(decalAtlas(lite ? 128 : 256));
  const decalGrid = { cols: DECAL_COLS, rows: DECAL_ROWS };
  const spriteGrid = { cols: ATLAS_COLS, rows: ATLAS_ROWS };
  const scarLayer = createLayer('scar', decals, 'normal', MAX_DECALS + MAX_NOW, decalGrid, 1, groundQuad());
  const markLayer = createLayer('mark', decals, 'add', MAX_DECALS + MAX_NOW, decalGrid, 2, groundQuad());
  const paintLayer = createLayer('paint', atlas, 'normal', MAX_SPRITES + MAX_NOW, spriteGrid, 4, new PlaneGeometry(1, 1));
  const lightLayer = createLayer('light', atlas, 'add', MAX_SPRITES + MAX_NOW, spriteGrid, 5, new PlaneGeometry(1, 1));
  const layers: Layer[] = [scarLayer, markLayer, paintLayer, lightLayer];
  for (const layer of layers) scene.add(layer.mesh);
  const meshes = [glowMesh, ribbonMesh, ringMesh, shardMesh, chunkMesh];

  const v3 = (): Vector3 => new Vector3();
  const glows = new Pool<Glow>(MAX_GLOWS, () => ({ pos: v3(), vel: v3(), color: new Color(), size: 1, grow: 0, age: 0, life: 1 }));
  const ribbons = new Pool<Ribbon>(MAX_RIBBONS, () => ({ a: v3(), b: v3(), color: new Color(), width: 1, age: 0, life: 1, delay: 0 }));
  const rings = new Pool<Ring>(MAX_RINGS, () => ({ pos: v3(), color: new Color(), radius: 1, age: 0, life: 1 }));
  const shards = new Pool<Shard>(MAX_SHARDS, () => ({ pos: v3(), vel: v3(), spin: v3(), rot: new Quaternion(), color: new Color(), size: 1, age: 0, life: 1 }));
  const sparkPool = new Pool<Spark>(lite ? MAX_SPARKS >> 1 : MAX_SPARKS, () => ({ pos: v3(), vel: v3(), color: new Color(), style: null as unknown as SparkStyle, age: 0, life: 1 }));
  const chunkPool = new Pool<Chunk>(lite ? MAX_CHUNKS >> 1 : MAX_CHUNKS, () => ({
    pos: v3(),
    vel: v3(),
    axis: v3(),
    rate: 0,
    rot: new Quaternion(),
    color: new Color(),
    sx: 1,
    sy: 1,
    sz: 1,
    style: null as unknown as ChunkStyle,
    phase: 0,
    age: 0,
    life: 1,
  }));
  const decalPool = new Pool<Decal>(MAX_DECALS, () => ({ pos: v3(), cell: 0, color: new Color(), size: 1, aspect: 1, angle: 0, spin: 0, grow: 0, glow: false, age: 0, life: 1 }));
  const spritePool = new Pool<Sprite>(MAX_SPRITES, () => ({ pos: v3(), vel: v3(), cell: 0, color: new Color(), size: 1, angle: 0, style: DEFAULT_SPRITE, age: 0, life: 1, delay: 0 }));
  const makeNow = (): Now[] => Array.from({ length: MAX_NOW }, () => ({ pos: v3(), cell: 0, color: new Color(), size: 1, angle: 0, alpha: 1, aspect: 1, flag: false }));
  const spritesNow = makeNow();
  const marksNow = makeNow();
  let nSpritesNow = 0;
  let nMarksNow = 0;

  const shardCount = lite ? 6 : 12;
  /** On the low tier sparks and chunks come at half count, never fewer than one. */
  const cut = (n: number): number => (lite ? Math.max(1, Math.ceil(n * 0.5)) : Math.max(0, Math.round(n)));
  const white = new Color('#ffffff');

  function glow(at: Vector3, color: Color, size: number, life: number, grow = 0, vel?: Vector3): void {
    const g = glows.take();
    g.pos.copy(at);
    if (vel) g.vel.copy(vel);
    else g.vel.set(0, 0, 0);
    g.color.copy(color);
    g.size = size;
    g.grow = grow;
    g.age = 0;
    g.life = life;
  }
  function ribbon(a: Vector3, b: Vector3, color: Color, width: number, life: number, delay = 0): void {
    const r = ribbons.take();
    r.a.copy(a);
    r.b.copy(b);
    r.color.copy(color);
    r.width = width;
    r.age = 0;
    r.life = life;
    r.delay = delay;
  }

  // Scratch values, so the per-frame code allocates nothing.
  const p = new Vector3();
  const q = new Vector3();
  const dir = new Vector3();
  const side = new Vector3();
  const up = new Vector3(0, 1, 0);
  const tilt = new Vector3();
  const across = new Vector3();
  const tint = new Color();
  const hot = new Color();
  const m = new Matrix4();
  const scale = new Vector3();
  const spin = new Quaternion();
  const roll = new Quaternion();
  const none = new Quaternion();
  const view = new Vector3();
  const camRight = new Vector3();
  const camUp = new Vector3();
  const zAxis = new Vector3(0, 0, 1);
  const basisA = new Vector3();
  const basisB = new Vector3();

  /** A random unit direction in a cone of half angle `spread` round `axis` (unit). */
  function cone(axis: Vector3, spread: number, out: Vector3): Vector3 {
    basisA.set(Math.abs(axis.y) < 0.9 ? 0 : 1, Math.abs(axis.y) < 0.9 ? 1 : 0, 0).cross(axis).normalize();
    basisB.crossVectors(axis, basisA);
    const a = Math.random() * Math.PI * 2;
    const r = Math.tan(Math.min(1.45, spread)) * Math.sqrt(Math.random());
    return out
      .copy(axis)
      .addScaledVector(basisA, Math.cos(a) * r)
      .addScaledVector(basisB, Math.sin(a) * r)
      .normalize();
  }
  /** A random direction thrown up from the ground: `upShare` 0 is flat, 1 straight up. */
  function hemisphere(upShare: number, out: Vector3): Vector3 {
    const a = Math.random() * Math.PI * 2;
    const rise = upShare * (0.6 + Math.random() * 0.4) + (1 - upShare) * Math.random() * 0.5;
    const flat = Math.sqrt(Math.max(0, 1 - rise * rise));
    return out.set(Math.cos(a) * flat, rise, Math.sin(a) * flat);
  }

  /** A curved cut across the target: an arc of short ribbons that sweeps in about 50 ms and tapers at both ends. */
  function slash(from: Vector3, to: Vector3, color: Color, crit: boolean, size = 1): void {
    dir.subVectors(to, from).setY(0);
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
    dir.normalize();
    side.set(-dir.z, 0, dir.x);
    // The cut runs across the line of attack at a random slant, so fast cuts do not stack on one stroke.
    const slant = (Math.random() - 0.5) * 1.6;
    tilt.copy(up).multiplyScalar(Math.cos(slant)).addScaledVector(side, Math.sin(slant));
    across.copy(side).multiplyScalar(Math.cos(slant)).addScaledVector(up, -Math.sin(slant));
    const radius = (crit ? 1.25 : 0.95) * size;
    const segments = 7;
    const start = 2.6;
    const end = 0.2;
    hot.copy(color).lerp(white, 0.45).multiplyScalar(crit ? 2.2 : 1.6);
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const a0 = start + (end - start) * t0;
      const a1 = start + (end - start) * t1;
      p.copy(to).addScaledVector(dir, -0.25).addScaledVector(across, Math.cos(a0) * radius).addScaledVector(tilt, Math.sin(a0) * radius * 0.8);
      q.copy(to).addScaledVector(dir, -0.25).addScaledVector(across, Math.cos(a1) * radius).addScaledVector(tilt, Math.sin(a1) * radius * 0.8);
      const taper = Math.sin(Math.PI * (t0 + t1) * 0.5);
      ribbon(p, q, hot, (crit ? 0.42 : 0.3) * size * (0.35 + 0.65 * taper), 0.16, t0 * 0.05);
    }
    glow(to, hot, (crit ? 1.6 : 1.0) * size, 0.12);
  }

  /** A jagged arc: a few kinked segments with a soft wide pass under a bright thin one. */
  function arc(from: Vector3, to: Vector3, color: Color): void {
    bolt(from, to, color, 0.4, 0.14, 0, 0);
  }

  const boltA = new Vector3();
  const boltB = new Vector3();
  const boltFork = new Vector3();
  const boltSide = new Vector3();
  const boltUp = new Vector3();
  function bolt(from: Vector3, to: Vector3, color: Color, width: number, life: number, delay = 0, forks = 1): void {
    dir.subVectors(to, from);
    const length = dir.length();
    if (length < 1e-3) return;
    boltSide.crossVectors(dir, up);
    if (boltSide.lengthSq() < 1e-6) boltSide.set(1, 0, 0);
    boltSide.normalize();
    boltUp.crossVectors(boltSide, dir).normalize();
    const kinks = Math.max(3, Math.min(lite ? 5 : 8, Math.round(length / 0.9)));
    const jitter = Math.min(0.6, length * 0.12);
    hot.copy(color).lerp(white, 0.55).multiplyScalar(1.8);
    const forkAt = forks > 0 && !lite ? 1 + Math.floor(Math.random() * (kinks - 2)) : -1;
    boltA.copy(from);
    for (let i = 1; i <= kinks; i++) {
      boltB.lerpVectors(from, to, i / kinks);
      if (i < kinks) {
        boltB.addScaledVector(boltSide, (Math.random() * 2 - 1) * jitter);
        boltB.addScaledVector(boltUp, (Math.random() * 2 - 1) * jitter * 0.6);
      }
      const d = delay + (life * 0.25 * i) / kinks;
      ribbon(boltA, boltB, color, width, life, d);
      ribbon(boltA, boltB, hot, width * 0.3, life * 0.9, d);
      if (i === forkAt) {
        // A fork leaves this kink at an angle and dies out in two thin steps.
        boltFork
          .subVectors(to, boltB)
          .multiplyScalar(0.35 + Math.random() * 0.2)
          .addScaledVector(boltSide, (Math.random() < 0.5 ? -1 : 1) * length * 0.18);
        q.copy(boltB).addScaledVector(boltFork, 0.5).addScaledVector(boltUp, (Math.random() - 0.5) * jitter);
        p.copy(boltB).add(boltFork);
        ribbon(boltB, q, hot, width * 0.22, life * 0.7, d);
        ribbon(q, p, hot, width * 0.14, life * 0.6, d + 0.02);
      }
      boltA.copy(boltB);
    }
    glow(to, hot, Math.max(0.7, width * 2.2), life * 0.8);
  }

  function debris(at: Vector3, color: Color, count: number, speed: number, size: number): void {
    for (let i = 0; i < count; i++) {
      const s = shards.take();
      const angle = Math.random() * Math.PI * 2;
      const out = speed * (0.4 + Math.random() * 0.6);
      s.pos.copy(at);
      s.vel.set(Math.cos(angle) * out, speed * (0.8 + Math.random() * 0.9), Math.sin(angle) * out);
      s.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
      s.rot.identity();
      s.color.copy(color).multiplyScalar(0.8 + Math.random() * 0.5);
      s.size = size * (0.6 + Math.random() * 0.8);
      s.age = 0;
      s.life = 0.35 + Math.random() * 0.3;
    }
  }

  function decal(at: Vector3, cell: number, color: Color, size: number, life: number, angle: number, aspect: number, spin: number, grow: number, isGlow: boolean): void {
    const d = decalPool.take();
    d.pos.set(at.x, Math.max(DECAL_Y + (isGlow ? 0.004 : 0), at.y), at.z);
    d.cell = cell;
    d.color.copy(color);
    d.size = size;
    d.aspect = aspect;
    d.angle = angle;
    d.spin = spin;
    d.grow = grow;
    d.glow = isGlow;
    d.age = 0;
    d.life = life;
  }

  function pushNow(list: Now[], n: number, at: Vector3, cell: number, color: Color, size: number, angle: number, alpha: number, aspect: number, flag: boolean): boolean {
    if (n >= MAX_NOW) return false;
    const r = list[n]!;
    r.pos.copy(at);
    r.cell = cell;
    r.color.copy(color);
    r.size = size;
    r.angle = angle;
    r.alpha = alpha;
    r.aspect = aspect;
    r.flag = flag;
    return true;
  }

  /** A camera-facing sprite matrix, rolled by `angle` on screen. */
  function spriteMatrix(at: Vector3, width: number, height: number, angle: number, camera: Camera): Matrix4 {
    roll.setFromAxisAngle(zAxis, angle);
    spin.copy(camera.quaternion).multiply(roll);
    return m.compose(at, spin, scale.set(width, height, 1));
  }
  /** A flat ground matrix turned by `angle` about Y, `length` along its angle and `width` across. */
  function groundMatrix(at: Vector3, length: number, width: number, angle: number): Matrix4 {
    spin.setFromAxisAngle(up, angle);
    return m.compose(at, spin, scale.set(length, 1, width));
  }

  /** How much of this frame the combat view has advanced already (see Effects.advance). */
  let advanced = 0;
  /** Ages, frees and moves every effect by `dt`, cut into steps no longer than MAX_STEP. */
  function step(dt: number): void {
    const steps = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-6));
    const h = dt / steps;
    for (let j = 0; j < steps; j++) stepOnce(h);
  }
  function stepOnce(dt: number): void {
    for (let i = glows.count - 1; i >= 0; i--) {
      const g = glows.items[i]!;
      g.age += dt;
      if (g.age >= g.life) glows.free(i);
      else g.pos.addScaledVector(g.vel, dt);
    }
    for (let i = ribbons.count - 1; i >= 0; i--) {
      const r = ribbons.items[i]!;
      r.age += dt;
      if (r.age >= r.life + r.delay) ribbons.free(i);
    }
    // Sparks fall and skip off the ground.
    for (let i = sparkPool.count - 1; i >= 0; i--) {
      const s = sparkPool.items[i]!;
      s.age += dt;
      if (s.age >= s.life) {
        sparkPool.free(i);
        continue;
      }
      const st = s.style;
      s.vel.y -= st.gravity * dt;
      s.vel.multiplyScalar(Math.max(0, 1 - st.drag * dt));
      s.pos.addScaledVector(s.vel, dt);
      if (s.pos.y < FLOOR) {
        s.pos.y = FLOOR;
        if (s.vel.y < 0) s.vel.y = -s.vel.y * st.bounce;
        s.vel.x *= 0.7;
        s.vel.z *= 0.7;
      }
    }
    for (let i = rings.count - 1; i >= 0; i--) {
      const r = rings.items[i]!;
      r.age += dt;
      if (r.age >= r.life) rings.free(i);
    }
    for (let i = shards.count - 1; i >= 0; i--) {
      const s = shards.items[i]!;
      s.age += dt;
      if (s.age >= s.life) {
        shards.free(i);
        continue;
      }
      s.vel.y -= GRAVITY * dt;
      s.pos.addScaledVector(s.vel, dt);
      if (s.pos.y < FLOOR) {
        s.pos.y = FLOOR;
        s.vel.y *= -0.3;
        s.vel.x *= 0.6;
        s.vel.z *= 0.6;
      }
      spin.setFromAxisAngle(q.copy(s.spin).normalize(), s.spin.length() * dt);
      s.rot.multiply(spin);
    }
    // Chunks fall, tumble, bounce and settle.
    for (let i = chunkPool.count - 1; i >= 0; i--) {
      const c = chunkPool.items[i]!;
      c.age += dt;
      if (c.age >= c.life) {
        chunkPool.free(i);
        continue;
      }
      const st = c.style;
      c.vel.y -= st.gravity * dt;
      c.vel.multiplyScalar(Math.max(0, 1 - st.drag * dt));
      if (st.flutter > 0 && c.pos.y > FLOOR + 0.02) {
        // A leaf rocks from side to side as it drifts down.
        c.pos.x += Math.cos(c.age * 7 + c.phase) * st.flutter * dt;
        c.pos.z += Math.sin(c.age * 5 + c.phase) * st.flutter * dt;
      }
      c.pos.addScaledVector(c.vel, dt);
      const rest = c.sy * 0.5;
      let grounded = false;
      if (c.pos.y < FLOOR + rest) {
        c.pos.y = FLOOR + rest;
        grounded = true;
        if (c.vel.y < 0) c.vel.y = -c.vel.y * st.bounce;
        c.vel.x *= 0.72;
        c.vel.z *= 0.72;
        c.rate *= 0.8;
      }
      if (!grounded || c.rate > 0.3) {
        spin.setFromAxisAngle(c.axis, c.rate * dt);
        c.rot.multiply(spin);
      }
    }
    for (let i = decalPool.count - 1; i >= 0; i--) {
      const d = decalPool.items[i]!;
      d.age += dt;
      if (d.age >= d.life) decalPool.free(i);
      else d.angle += d.spin * dt;
    }
    // Sprites move, fall and turn once their delay is up; one that falls stops on the ground.
    for (let i = spritePool.count - 1; i >= 0; i--) {
      const s = spritePool.items[i]!;
      s.age += dt;
      if (s.age >= s.life + s.delay) {
        spritePool.free(i);
        continue;
      }
      if (s.age < s.delay) continue;
      const st = s.style;
      s.vel.y -= st.gravity * dt;
      s.vel.multiplyScalar(Math.max(0, 1 - st.drag * dt));
      s.pos.addScaledVector(s.vel, dt);
      if (st.gravity > 0 && s.pos.y < FLOOR + s.size * 0.3) {
        s.pos.y = FLOOR + s.size * 0.3;
        s.vel.set(0, 0, 0);
      }
      s.angle += st.spin * dt;
    }
  }

  const effects: Effects = {
    atlas,
    lite,

    strike(kind, from, to, color, crit) {
      const boost = crit ? 1.5 : 1;
      switch (kind) {
        case 'slash':
          slash(from, to, color, crit);
          return;
        case 'smash': {
          slash(from, to, color, crit, 1.15);
          hot.copy(color).lerp(white, 0.3).multiplyScalar(1.4 * boost);
          p.copy(to).setY(RING_Y);
          effects.ring(p, hot, crit ? 1.6 : 1.1, 0.28);
          debris(p, tint.copy(color).multiplyScalar(0.55).lerp(white, 0.1), lite ? 3 : 5, 3.5, 0.09);
          return;
        }
        case 'shot':
          hot.copy(color).lerp(white, 0.55).multiplyScalar(1.8 * boost);
          glow(to, hot, crit ? 1.3 : 0.8, 0.12, 2);
          debris(to, hot, lite ? 2 : 4, 3, 0.05);
          return;
        case 'beam':
          hot.copy(color).lerp(white, 0.6).multiplyScalar(1.8 * boost);
          glow(to, hot, crit ? 1.6 : 1.1, 0.16, 3);
          dir.subVectors(to, from).normalize();
          side.crossVectors(dir, up).normalize();
          // A short cross flare at the point of entry.
          ribbon(p.copy(to).addScaledVector(side, -0.6), q.copy(to).addScaledVector(side, 0.6), hot, 0.16, 0.12);
          return;
        case 'lightning':
          hot.copy(color).lerp(white, 0.5).multiplyScalar(1.8 * boost);
          glow(to, hot, crit ? 1.4 : 0.95, 0.12, 2);
          for (let i = 0; i < 3; i++) {
            const angle = Math.random() * Math.PI * 2;
            q.set(to.x + Math.cos(angle) * 0.7, to.y + (Math.random() - 0.3) * 0.7, to.z + Math.sin(angle) * 0.7);
            ribbon(to, q, hot, 0.08, 0.09);
          }
          return;
        case 'orb':
          hot.copy(color).lerp(white, 0.35).multiplyScalar(1.6 * boost);
          glow(to, hot, crit ? 2.0 : 1.4, 0.2, 3);
          effects.ring(p.copy(to).setY(RING_Y), hot, crit ? 1.3 : 0.9, 0.3);
          return;
      }
    },

    arc,
    bolt,

    spark(at, color, size) {
      hot.copy(color).lerp(white, 0.4).multiplyScalar(1.6);
      glow(at, hot, size, 0.14, size * 2);
    },

    ring(at, color, radius, life = 0.35) {
      const r = rings.take();
      r.pos.copy(at).setY(RING_Y);
      r.color.copy(color);
      r.radius = radius;
      r.age = 0;
      r.life = life;
    },

    burst(at, color, size) {
      hot.copy(color).lerp(white, 0.5).multiplyScalar(1.8);
      glow(at, hot, 1.8 * size, 0.18, 3 * size);
      effects.ring(at, hot, 1.4 * size, 0.4);
      const n = Math.round(shardCount * Math.min(2, Math.max(0.7, size)));
      for (let i = 0; i < n; i++) {
        const s = shards.take();
        const angle = Math.random() * Math.PI * 2;
        const out = (2.5 + Math.random() * 3.5) * Math.sqrt(size);
        s.pos.copy(at);
        s.vel.set(Math.cos(angle) * out, 4 + Math.random() * 5, Math.sin(angle) * out);
        s.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
        s.rot.identity();
        s.color.copy(color).multiplyScalar(0.8 + Math.random() * 0.5);
        s.size = (0.1 + Math.random() * 0.12) * Math.sqrt(size);
        s.age = 0;
        s.life = 0.45 + Math.random() * 0.3;
      }
    },

    rise(at, color) {
      hot.copy(color).lerp(white, 0.4).multiplyScalar(1.5);
      effects.ring(p.copy(at), hot, 1.0, 0.5);
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        q.set(at.x + Math.cos(angle) * 0.7, at.y + 0.2, at.z + Math.sin(angle) * 0.7);
        glow(q, hot, 0.5, 0.7, -0.3, dir.set(0, 3 + Math.random(), 0));
      }
    },

    glow,
    streak: ribbon,
    debris,

    column(at, color, height, width, life) {
      q.copy(at);
      q.y += height;
      ribbon(at, q, color, width, life);
      tint.copy(color).lerp(white, 0.6);
      ribbon(at, q, tint, width * 0.3, life * 0.8);
    },

    sparks(at, color, count, speed, style, aim) {
      const n = cut(count);
      for (let i = 0; i < n; i++) {
        const s = sparkPool.take();
        s.pos.copy(at);
        if (aim) cone(aim, style.spread, s.vel);
        else hemisphere(style.up, s.vel);
        s.vel.multiplyScalar(speed * (0.45 + Math.random() * 0.55));
        s.color.copy(color).multiplyScalar(0.75 + Math.random() * 0.5);
        s.style = style;
        s.age = 0;
        s.life = style.life * (0.6 + Math.random() * 0.6);
      }
    },

    chunks(at, color, count, speed, style, aim) {
      const n = cut(count);
      for (let i = 0; i < n; i++) {
        const c = chunkPool.take();
        c.pos.copy(at);
        if (aim) cone(aim, style.spread, c.vel);
        else hemisphere(style.up, c.vel);
        c.vel.multiplyScalar(speed * (0.45 + Math.random() * 0.55));
        c.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
        c.rate = style.spin * (0.5 + Math.random());
        c.rot.setFromAxisAngle(c.axis, Math.random() * Math.PI * 2);
        c.color.copy(color).multiplyScalar(0.8 + Math.random() * 0.35);
        const k = style.size * (0.6 + Math.random() * 0.8);
        c.sx = k * style.shape[0];
        c.sy = k * style.shape[1];
        c.sz = k * style.shape[2];
        c.style = style;
        c.phase = Math.random() * Math.PI * 2;
        c.age = 0;
        c.life = style.life * (0.75 + Math.random() * 0.5);
      }
    },

    scar(at, cell, color, size, life, angle = Math.random() * Math.PI * 2, aspect = 1) {
      decal(at, cell, color, size, life, angle, aspect, 0, 0, false);
    },

    mark(at, cell, color, size, life, angle = Math.random() * Math.PI * 2, aspect = 1, turn = 0, grow = 0) {
      decal(at, cell, color, size, life, angle, aspect, turn, grow, true);
    },

    markNow(at, cell, color, size, angle, alpha, isGlow, aspect = 1) {
      if (pushNow(marksNow, nMarksNow, at, cell, color, size, angle, alpha, aspect, isGlow)) nMarksNow++;
    },

    sprite(at, cell, color, size, style, vel, angle = 0, delay = 0) {
      const s = spritePool.take();
      s.pos.copy(at);
      if (vel) s.vel.copy(vel);
      else s.vel.set(0, 0, 0);
      s.cell = cell;
      s.color.copy(color);
      s.size = size;
      s.angle = angle;
      s.style = style;
      s.age = 0;
      s.life = style.life;
      s.delay = delay;
    },

    spriteNow(at, cell, color, size, angle, alpha, paint = false, aspect = 1) {
      if (pushNow(spritesNow, nSpritesNow, at, cell, color, size, angle, alpha, aspect, paint)) nSpritesNow++;
    },

    advance(dt) {
      advanced += dt;
      step(dt);
    },

    clearNow() {
      nSpritesNow = 0;
      nMarksNow = 0;
    },

    update(rawDt, camera) {
      // The combat view may have advanced part of this frame already (see advance).
      const rest = fxDelta(rawDt) - advanced;
      advanced = 0;
      if (rest > 1e-6) step(rest);
      view.setFromMatrixPosition(camera.matrixWorld);
      camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);

      let n = 0;
      for (let i = 0; i < glows.count; i++) {
        const g = glows.items[i]!;
        const k = g.age / g.life;
        const size = Math.max(0.01, g.size + g.grow * g.age);
        glowMesh.setMatrixAt(n, m.compose(g.pos, camera.quaternion, scale.set(size, size, size)));
        glowMesh.setColorAt(n, tint.copy(g.color).multiplyScalar(1 - k * k));
        n++;
      }
      glowMesh.count = n;

      n = 0;
      for (let i = 0; i < ribbons.count; i++) {
        const r = ribbons.items[i]!;
        if (r.age < r.delay) continue;
        const k = (r.age - r.delay) / r.life;
        if (!ribbonMatrix(r.a, r.b, r.width * (1 - 0.5 * k), view, m)) continue;
        ribbonMesh.setMatrixAt(n, m);
        ribbonMesh.setColorAt(n, tint.copy(r.color).multiplyScalar(1 - k));
        n++;
      }
      // Sparks: streaks along their velocity, drawn in the same mesh.
      for (let i = 0; i < sparkPool.count; i++) {
        const s = sparkPool.items[i]!;
        const st = s.style;
        const k = s.age / s.life;
        const speed = s.vel.length();
        const length = Math.min(1.4, Math.max(0.05, speed * st.stretch));
        p.copy(s.pos);
        if (speed > 1e-4) p.addScaledVector(s.vel, -length / speed);
        else p.y += 0.05;
        if (!ribbonMatrix(p, s.pos, st.width * (1 - 0.5 * k), view, m)) continue;
        ribbonMesh.setMatrixAt(n, m);
        ribbonMesh.setColorAt(n, tint.copy(s.color).multiplyScalar((1 - k) ** 1.5));
        n++;
      }
      ribbonMesh.count = n;

      n = 0;
      for (let i = 0; i < rings.count; i++) {
        const r = rings.items[i]!;
        const k = r.age / r.life;
        // Out fast, then fade: the ring reaches 80% of its radius in the first third of its life.
        const reach = 1 - (1 - k) ** 3;
        const size = Math.max(0.05, r.radius * reach * 2.5);
        ringMesh.setMatrixAt(n, m.compose(r.pos, none, scale.set(size, 1, size)));
        ringMesh.setColorAt(n, tint.copy(r.color).multiplyScalar(1 - k));
        n++;
      }
      ringMesh.count = n;

      n = 0;
      for (let i = 0; i < shards.count; i++) {
        const s = shards.items[i]!;
        const k = s.age / s.life;
        const size = s.size * (1 - k * k);
        shardMesh.setMatrixAt(n, m.compose(s.pos, s.rot, scale.set(size, size * 1.6, size)));
        shardMesh.setColorAt(n, s.color);
        n++;
      }
      shardMesh.count = n;

      // Chunks: lit bodies; hot ones cool as they go.
      n = 0;
      for (let i = 0; i < chunkPool.count; i++) {
        const c = chunkPool.items[i]!;
        const k = c.age / c.life;
        const shrink = k > 0.78 ? 1 - (k - 0.78) / 0.22 : 1;
        chunkMesh.setMatrixAt(n, m.compose(c.pos, c.rot, scale.set(c.sx * shrink, c.sy * shrink, c.sz * shrink)));
        chunkMesh.setColorAt(n, c.color);
        chunkGlow.setX(n, c.style.glow * (1 - k) ** 2);
        n++;
      }
      chunkMesh.count = n;
      chunkGlow.needsUpdate = n > 0;

      // Ground marks: a scar fades in fast, holds and fades over its last 40%; a glow cools from the start.
      scarLayer.count = 0;
      markLayer.count = 0;
      for (let i = 0; i < decalPool.count; i++) {
        const d = decalPool.items[i]!;
        const k = d.age / d.life;
        const size = d.size + d.grow * d.age;
        groundMatrix(d.pos, size * 2 * d.aspect, size * 2, d.angle);
        if (d.glow) pushInstance(markLayer, m, tint.copy(d.color).multiplyScalar((1 - k) ** 2 * Math.min(1, d.age * 25)), 1, d.cell);
        else pushInstance(scarLayer, m, d.color, Math.min(1, d.age * 16) * (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4), d.cell);
      }
      for (let i = 0; i < nMarksNow; i++) {
        const r = marksNow[i]!;
        r.pos.y = Math.max(r.pos.y, DECAL_Y + 0.008);
        groundMatrix(r.pos, r.size * 2 * r.aspect, r.size * 2, r.angle);
        if (r.flag) pushInstance(markLayer, m, tint.copy(r.color).multiplyScalar(r.alpha), 1, r.cell);
        else pushInstance(scarLayer, m, r.color, r.alpha, r.cell);
      }
      nMarksNow = 0;

      // Sprites: camera-facing atlas shapes that move, fall, turn and fade.
      paintLayer.count = 0;
      lightLayer.count = 0;
      for (let i = 0; i < spritePool.count; i++) {
        const s = spritePool.items[i]!;
        if (s.age < s.delay) continue;
        const st = s.style;
        const age = s.age - s.delay;
        const k = age / s.life;
        const size = Math.max(0.01, s.size + st.grow * age);
        const fade = (st.fadeIn > 0 ? Math.min(1, age / st.fadeIn) : 1) * (k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5);
        const angle = st.align && s.vel.lengthSq() > 1e-4 ? Math.atan2(s.vel.dot(camUp), s.vel.dot(camRight)) : s.angle;
        spriteMatrix(s.pos, size, size * st.aspect, angle, camera);
        if (st.paint) pushInstance(paintLayer, m, s.color, fade, s.cell);
        else pushInstance(lightLayer, m, tint.copy(s.color).multiplyScalar(fade), 1, s.cell);
      }
      for (let i = 0; i < nSpritesNow; i++) {
        const r = spritesNow[i]!;
        spriteMatrix(r.pos, r.size, r.size * r.aspect, r.angle, camera);
        if (r.flag) pushInstance(paintLayer, m, r.color, r.alpha, r.cell);
        else pushInstance(lightLayer, m, tint.copy(r.color).multiplyScalar(r.alpha), 1, r.cell);
      }
      nSpritesNow = 0;

      for (const layer of layers) flushLayer(layer);
      for (const mesh of meshes) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
      }

      fxCount('glows', glows.count);
      fxCount('ribbons', ribbons.count);
      fxCount('sparks', sparkPool.count);
      fxCount('rings', rings.count);
      fxCount('shards', shards.count);
      fxCount('chunks', chunkPool.count);
      fxCount('decals', decalPool.count);
      fxCount('sprites', spritePool.count);
      fxFrameEnd();
    },

    dispose() {
      for (const mesh of meshes) {
        scene.remove(mesh);
        mesh.dispose();
      }
      for (const layer of layers) disposeLayer(layer);
      for (const d of disposables) d.dispose();
    },
  };
  return effects;
}
